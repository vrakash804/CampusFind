import { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AuditAction,
  AuditLogEntry,
  BOOTSTRAPPED_ADMIN_EMAIL,
  CampusItem,
  ClaimStatus,
  ItemCategory,
  ItemType,
  OwnershipClaim,
  PrivateItemSecret,
  RiskLevel,
  TrustStatus,
  UserProfile,
  UserRole,
  VALIDATION_LIMITS,
} from '../types/campus';
import { db, handleFirestoreError, OperationType } from './firebase';
import { STARTER_PRIVATE_SECRETS, STARTER_PUBLIC_ITEMS } from './seedData';

function clampText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function generateSafeId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${Date.now()}_${hex}`;
}

export function generateSecureOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const code = 100000 + (buf[0] % 900000);
  return String(code);
}

export async function appendAuditLog(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: UserRole;
  action: AuditAction;
  targetId: string;
  summary: string;
  severity?: 'info' | 'warning' | 'critical';
}): Promise<void> {
  const logId = generateSafeId('log');
  const logRef = doc(db, 'audit_logs', logId);
  try {
    await setDoc(logRef, {
      id: logId,
      action: params.action,
      actorUid: params.actorUid,
      actorEmail: clampText(params.actorEmail, 160),
      actorRole: params.actorRole,
      targetId: clampText(params.targetId, 128),
      summary: clampText(params.summary, VALIDATION_LIMITS.SUMMARY_MAX),
      severity: params.severity ?? 'info',
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `audit_logs/${logId}`);
  }
}

export async function ensureUserProfile(firebaseUser: FirebaseUser): Promise<UserProfile> {
  const uid = firebaseUser.uid;
  const email = firebaseUser.email ?? '';
  const userRef = doc(db, 'users', uid);
  const staffRoleRef = doc(db, 'staff_roles', uid);

  let authoritativeRole: UserRole =
    email === BOOTSTRAPPED_ADMIN_EMAIL && firebaseUser.emailVerified ? 'admin' : 'student';

  try {
    const staffSnap = await getDoc(staffRoleRef);
    if (staffSnap.exists()) {
      const roleData = staffSnap.data();
      if (roleData.role === 'admin' || roleData.role === 'security') {
        authoritativeRole = roleData.role;
      }
    }
  } catch {
    // Non-staff users or unprovisioned staff_roles simply fall back to default role
  }

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return {
        ...data,
        role: authoritativeRole !== 'student' ? authoritativeRole : data.role,
      };
    }

    const isEduEmail = VALIDATION_LIMITS.COLLEGE_EMAIL_PATTERN.test(email);
    const newProfile: UserProfile = {
      uid,
      displayName: clampText(firebaseUser.displayName || email.split('@')[0] || 'Campus Member', 80),
      email: clampText(email, 160),
      collegeEmail: isEduEmail ? clampText(email, 160) : '',
      collegeVerified: isEduEmail,
      role: authoritativeRole,
      trustStatus: 'good',
      failedClaimsCount: 0,
      activeClaimsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, newProfile);
    await appendAuditLog({
      actorUid: uid,
      actorEmail: email,
      actorRole: authoritativeRole,
      action: 'AUTH_VERIFIED',
      targetId: uid,
      summary: `Verified session initialized for ${clampText(email, 80)} (${authoritativeRole})`,
      severity: 'info',
    });

    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function seedStarterCatalogIfEmpty(adminProfile: UserProfile): Promise<boolean> {
  if (adminProfile.role !== 'admin') return false;
  try {
    const existingSnap = await getDocs(
      query(collection(db, 'items'), where('visibility', '==', 'campus'), limit(1))
    );
    if (!existingSnap.empty) return false;

    const batch = writeBatch(db);
    for (const item of STARTER_PUBLIC_ITEMS) {
      const itemRef = doc(db, 'items', item.id);
      batch.set(itemRef, {
        ...item,
        status: 'active',
        reporterUid: adminProfile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const secret = STARTER_PRIVATE_SECRETS[item.id];
      if (secret) {
        const secretRef = doc(db, 'items', item.id, 'private_secrets', 'verification');
        batch.set(secretRef, {
          ...secret,
          reporterUid: adminProfile.uid,
          createdAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'items/seed');
  }
}

export async function submitCollegeEmailRequest(
  userProfile: UserProfile,
  collegeEmail: string
): Promise<boolean> {
  const normalized = clampText(collegeEmail.toLowerCase(), 160);
  if (!VALIDATION_LIMITS.COLLEGE_EMAIL_PATTERN.test(normalized)) {
    throw new Error('Please enter a valid institutional email ending in .edu or .ac.*');
  }

  // Only auto-verify if the user's authenticated Firebase token email matches this exact institutional address.
  const matchesVerifiedTokenEmail =
    userProfile.email.toLowerCase() === normalized;

  const userRef = doc(db, 'users', userProfile.uid);
  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      collegeEmail: normalized,
      collegeVerified: matchesVerifiedTokenEmail,
      updatedAt: serverTimestamp(),
    });
    const logId = generateSafeId('log');
    batch.set(doc(db, 'audit_logs', logId), {
      id: logId,
      action: 'COLLEGE_EMAIL_VERIFIED',
      actorUid: userProfile.uid,
      actorEmail: userProfile.email,
      actorRole: userProfile.role,
      targetId: userProfile.uid,
      summary: matchesVerifiedTokenEmail
        ? `Institutional email auto-verified via Google OAuth: ${normalized}`
        : `Submitted institutional email for Campus Security verification: ${normalized}`,
      severity: 'info',
      timestamp: serverTimestamp(),
    });
    await batch.commit();
    return matchesVerifiedTokenEmail;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
  }
}

export async function approveCollegeEmailVerification(
  officer: UserProfile,
  targetUser: UserProfile
): Promise<void> {
  if (officer.role !== 'security' && officer.role !== 'admin') {
    throw new Error('Only Campus Security or Admins can verify institutional emails.');
  }
  if (!targetUser.collegeEmail || !VALIDATION_LIMITS.COLLEGE_EMAIL_PATTERN.test(targetUser.collegeEmail)) {
    throw new Error('User has not submitted a valid .edu or .ac.* campus email.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', targetUser.uid), {
    collegeVerified: true,
    updatedAt: serverTimestamp(),
  });
  const logId = generateSafeId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    id: logId,
    action: 'COLLEGE_EMAIL_VERIFIED',
    actorUid: officer.uid,
    actorEmail: officer.email,
    actorRole: officer.role,
    targetId: targetUser.uid,
    summary: `Approved campus email verification for ${targetUser.collegeEmail}`,
    severity: 'info',
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

function toMillis(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function subscribeCampusItems(
  onItems: (items: CampusItem[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'items'),
    where('visibility', '==', 'campus'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CampusItem[] = snapshot.docs
        .map((d) => d.data() as CampusItem)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      onItems(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, 'items');
      }
    }
  );
}

export function subscribeUserClaims(
  uid: string,
  onClaims: (claims: OwnershipClaim[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'claims'),
    where('claimantUid', '==', uid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const claims = snapshot.docs
        .map((d) => d.data() as OwnershipClaim)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      onClaims(claims);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'claims')
  );
}

export function subscribeAllClaimsForSecurity(
  onClaims: (claims: OwnershipClaim[]) => void
): Unsubscribe {
  const q = query(collection(db, 'claims'), orderBy('createdAt', 'desc'), limit(80));
  return onSnapshot(
    q,
    (snapshot) => {
      onClaims(snapshot.docs.map((d) => d.data() as OwnershipClaim));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'claims')
  );
}

export function subscribeAllUsersForSecurity(
  onUsers: (users: UserProfile[]) => void
): Unsubscribe {
  const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(80));
  return onSnapshot(
    q,
    (snapshot) => {
      onUsers(snapshot.docs.map((d) => d.data() as UserProfile));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'users')
  );
}

export function subscribeAuditLogs(
  onLogs: (logs: AuditLogEntry[]) => void
): Unsubscribe {
  const q = query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      onLogs(snapshot.docs.map((d) => d.data() as AuditLogEntry));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'audit_logs')
  );
}

export async function reportCampusItem(
  userProfile: UserProfile,
  input: {
    title: string;
    type: ItemType;
    category: ItemCategory;
    location: string;
    building: string;
    dateOccurred: string;
    description: string;
    verificationPrompt: string;
    secretMark: string;
    serialNumber: string;
    imageUrl: string;
  }
): Promise<string> {
  const title = clampText(input.title, VALIDATION_LIMITS.TITLE_MAX);
  const location = clampText(input.location, VALIDATION_LIMITS.LOCATION_MAX);
  const building = clampText(input.building, VALIDATION_LIMITS.BUILDING_MAX);
  const description = clampText(input.description, VALIDATION_LIMITS.DESCRIPTION_MAX);
  const verificationPrompt = clampText(input.verificationPrompt, VALIDATION_LIMITS.PROMPT_MAX);
  const secretMark = clampText(input.secretMark, VALIDATION_LIMITS.SECRET_MAX);
  const serialNumber = clampText(input.serialNumber, VALIDATION_LIMITS.SERIAL_MAX);

  if (title.length < VALIDATION_LIMITS.TITLE_MIN) {
    throw new Error('Title must be at least 3 characters.');
  }
  if (description.length < VALIDATION_LIMITS.DESCRIPTION_MIN) {
    throw new Error('Public description must be at least 5 characters.');
  }
  if (secretMark.length < VALIDATION_LIMITS.SECRET_MIN) {
    throw new Error('Please provide a private distinguishing detail for ownership verification.');
  }

  const itemId = generateSafeId('item');
  const firstWord = userProfile.displayName.split(' ')[0] || 'Member';
  const reporterAlias = clampText(
    userProfile.role === 'security' || userProfile.role === 'admin'
      ? 'Campus Security Desk'
      : `${firstWord} · Verified Campus Member`,
    60
  );

  const batch = writeBatch(db);
  batch.set(doc(db, 'items', itemId), {
    id: itemId,
    title,
    type: input.type,
    category: input.category,
    location,
    building,
    dateOccurred: clampText(input.dateOccurred, 40),
    description,
    verificationPrompt,
    imageUrl: clampText(input.imageUrl, 300),
    status: 'active',
    visibility: 'campus',
    reporterUid: userProfile.uid,
    reporterAlias,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Private ownership verification details stored strictly in isolated subcollection
  batch.set(doc(db, 'items', itemId, 'private_secrets', 'verification'), {
    itemId,
    reporterUid: userProfile.uid,
    secretMark,
    serialNumber,
    createdAt: serverTimestamp(),
  });

  const logId = generateSafeId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    id: logId,
    action: 'ITEM_REPORTED',
    actorUid: userProfile.uid,
    actorEmail: userProfile.email,
    actorRole: userProfile.role,
    targetId: itemId,
    summary: `Reported ${input.type} item "${clampText(title, 60)}" at ${clampText(building, 40)}`,
    severity: 'info',
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
    return itemId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `items/${itemId}`);
  }
}

export async function fetchPrivateItemSecret(itemId: string): Promise<PrivateItemSecret | null> {
  const path = `items/${itemId}/private_secrets/verification`;
  try {
    const snap = await getDoc(doc(db, 'items', itemId, 'private_secrets', 'verification'));
    return snap.exists() ? (snap.data() as PrivateItemSecret) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitOwnershipClaim(
  userProfile: UserProfile,
  item: CampusItem,
  proofAnswer: string,
  existingUserClaims: OwnershipClaim[]
): Promise<string> {
  if (userProfile.trustStatus === 'restricted') {
    throw new Error('Your account is temporarily restricted from submitting claims. Contact Campus Security.');
  }
  if (userProfile.activeClaimsCount >= VALIDATION_LIMITS.MAX_ACTIVE_CLAIMS) {
    throw new Error('Fraud guard: Maximum of 3 active pending claims allowed per account.');
  }

  if (
    item.reporterUid === userProfile.uid &&
    userProfile.role !== 'security' &&
    userProfile.role !== 'admin'
  ) {
    throw new Error('You cannot submit an ownership claim on an item you reported.');
  }

  const alreadyClaimed = existingUserClaims.some(
    (c) => c.itemId === item.id && (c.status === 'pending' || c.status === 'approved')
  );
  if (alreadyClaimed) {
    throw new Error('You already have an active verification claim for this item.');
  }

  const cleanProof = clampText(proofAnswer, VALIDATION_LIMITS.PROOF_MAX);
  if (cleanProof.length < VALIDATION_LIMITS.PROOF_MIN) {
    throw new Error('Please provide detailed ownership proof (at least 4 characters).');
  }

  // Deterministic fraud-risk assessment
  let riskLevel: RiskLevel = 'low';
  let riskReason = 'Verified identity · Standard claim';
  if (userProfile.failedClaimsCount >= 2 || userProfile.trustStatus === 'flagged') {
    riskLevel = 'high';
    riskReason = `Elevated risk: ${userProfile.failedClaimsCount} prior failed claim(s)`;
  } else if (!userProfile.collegeVerified) {
    riskLevel = 'medium';
    riskReason = 'Institutional .edu verification pending';
  } else if (cleanProof.length < 15) {
    riskLevel = 'medium';
    riskReason = 'Concise ownership description; manual check advised';
  }

  const verifiedClaimantEmail = userProfile.collegeVerified
    ? userProfile.collegeEmail
    : userProfile.email;

  const claimId = generateSafeId('claim');
  const batch = writeBatch(db);

  batch.set(doc(db, 'claims', claimId), {
    id: claimId,
    itemId: item.id,
    itemTitle: clampText(item.title, 100),
    itemType: item.type,
    claimantUid: userProfile.uid,
    claimantName: clampText(userProfile.displayName, 80),
    claimantEmail: clampText(verifiedClaimantEmail, 160),
    proofAnswer: cleanProof,
    status: 'pending',
    riskLevel,
    riskReason,
    collectionOtp: '',
    reviewedBy: '',
    reviewNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'users', userProfile.uid), {
    activeClaimsCount: userProfile.activeClaimsCount + 1,
    updatedAt: serverTimestamp(),
  });

  if (item.status === 'active' || item.status === 'matched') {
    batch.update(doc(db, 'items', item.id), {
      status: 'pending_claim',
      updatedAt: serverTimestamp(),
    });
  }

  const logId = generateSafeId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    id: logId,
    action: 'CLAIM_SUBMITTED',
    actorUid: userProfile.uid,
    actorEmail: userProfile.email,
    actorRole: userProfile.role,
    targetId: claimId,
    summary: `Submitted claim for "${clampText(item.title, 50)}" (Risk: ${riskLevel})`,
    severity: riskLevel === 'high' ? 'warning' : 'info',
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
    return claimId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `claims/${claimId}`);
  }
}

export async function reviewClaimDecision(
  officer: UserProfile,
  claim: OwnershipClaim,
  decision: Extract<ClaimStatus, 'approved' | 'rejected' | 'flagged'>,
  reviewNote: string,
  claimantProfile?: UserProfile
): Promise<string> {
  const cleanNote = clampText(reviewNote || (decision === 'approved' ? 'Ownership verified against private custody record.' : 'Details did not match private record.'), VALIDATION_LIMITS.REVIEW_NOTE_MAX);
  const otp = decision === 'approved' ? generateSecureOtp() : '';

  const batch = writeBatch(db);

  batch.update(doc(db, 'claims', claim.id), {
    status: decision,
    collectionOtp: otp,
    reviewedBy: officer.uid,
    reviewNote: cleanNote,
    riskLevel: decision === 'flagged' ? 'high' : claim.riskLevel,
    riskReason: decision === 'flagged' ? `Flagged by ${officer.displayName}: ${clampText(cleanNote, 120)}` : claim.riskReason,
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'items', claim.itemId), {
    status: decision === 'approved' ? 'verified' : 'active',
    updatedAt: serverTimestamp(),
  });

  if (claimantProfile) {
    const nextActive = Math.max(0, claimantProfile.activeClaimsCount - 1);
    const nextFailed =
      decision === 'rejected' || decision === 'flagged'
        ? claimantProfile.failedClaimsCount + 1
        : claimantProfile.failedClaimsCount;

    let nextTrust: TrustStatus = claimantProfile.trustStatus;
    if (decision === 'flagged' || nextFailed >= 4) {
      nextTrust = 'restricted';
    } else if (nextFailed >= 2 && nextTrust === 'good') {
      nextTrust = 'flagged';
    }

    batch.update(doc(db, 'users', claimantProfile.uid), {
      activeClaimsCount: nextActive,
      failedClaimsCount: nextFailed,
      trustStatus: nextTrust,
      updatedAt: serverTimestamp(),
    });
  }

  const logId = generateSafeId('log');
  const action: AuditAction =
    decision === 'approved'
      ? 'CLAIM_APPROVED'
      : decision === 'flagged'
        ? 'FRAUD_FLAGGED'
        : 'CLAIM_REJECTED';

  batch.set(doc(db, 'audit_logs', logId), {
    id: logId,
    action,
    actorUid: officer.uid,
    actorEmail: officer.email,
    actorRole: officer.role,
    targetId: claim.id,
    summary: `${decision.toUpperCase()} claim for "${clampText(claim.itemTitle, 45)}" (${claim.claimantEmail})`,
    severity: decision === 'flagged' ? 'critical' : decision === 'rejected' ? 'warning' : 'info',
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
    return otp;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `claims/${claim.id}`);
  }
}

export async function verifyOtpAndCollect(
  officer: UserProfile,
  claim: OwnershipClaim,
  enteredOtp: string
): Promise<void> {
  if (claim.status !== 'approved') {
    throw new Error('Only approved claims can complete OTP collection.');
  }
  if (!claim.collectionOtp || enteredOtp.trim() !== claim.collectionOtp) {
    throw new Error('Invalid 6-digit Collection OTP. Please verify the claimant’s code.');
  }

  const combinedReviewNote = clampText(
    `${claim.reviewNote ? claim.reviewNote + ' · ' : ''}Handover verified via OTP`,
    VALIDATION_LIMITS.REVIEW_NOTE_MAX
  );

  const batch = writeBatch(db);
  batch.update(doc(db, 'claims', claim.id), {
    status: 'collected',
    reviewedBy: officer.uid,
    reviewNote: combinedReviewNote,
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'items', claim.itemId), {
    status: 'collected',
    updatedAt: serverTimestamp(),
  });

  const logId = generateSafeId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    id: logId,
    action: 'OTP_COLLECTED',
    actorUid: officer.uid,
    actorEmail: officer.email,
    actorRole: officer.role,
    targetId: claim.id,
    summary: `OTP handover completed for "${clampText(claim.itemTitle, 50)}" to ${claim.claimantEmail}`,
    severity: 'info',
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `claims/${claim.id}`);
  }
}

export async function updateUserTrustStatus(
  officer: UserProfile,
  targetUser: UserProfile,
  trustStatus: TrustStatus
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', targetUser.uid), {
    trustStatus,
    updatedAt: serverTimestamp(),
  });

  const logId = generateSafeId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    id: logId,
    action: 'USER_RESTRICTED',
    actorUid: officer.uid,
    actorEmail: officer.email,
    actorRole: officer.role,
    targetId: targetUser.uid,
    summary: `Set account trust status for ${targetUser.email} to ${trustStatus}`,
    severity: trustStatus === 'restricted' ? 'critical' : 'warning',
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function assignUserRole(
  admin: UserProfile,
  targetUser: UserProfile,
  newRole: UserRole
): Promise<void> {
  if (admin.role !== 'admin') {
    throw new Error('Only Campus Admins can modify user roles.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', targetUser.uid), {
    role: newRole,
    updatedAt: serverTimestamp(),
  });

  const staffRef = doc(db, 'staff_roles', targetUser.uid);
  if (newRole === 'security' || newRole === 'admin') {
    batch.set(staffRef, {
      uid: targetUser.uid,
      email: targetUser.email,
      role: newRole,
      assignedBy: admin.uid,
      createdAt: serverTimestamp(),
    });
  } else {
    batch.delete(staffRef);
  }

  const logId = generateSafeId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    id: logId,
    action: 'ROLE_UPDATED',
    actorUid: admin.uid,
    actorEmail: admin.email,
    actorRole: admin.role,
    targetId: targetUser.uid,
    summary: `Updated role for ${targetUser.email} to ${newRole}`,
    severity: 'warning',
    timestamp: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `staff_roles/${targetUser.uid}`);
  }
}
