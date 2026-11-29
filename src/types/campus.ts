export type ItemType = 'lost' | 'found';

export type ItemCategory =
  | 'Electronics'
  | 'Bags & Backpacks'
  | 'Keys & ID Cards'
  | 'Drinkware & Accessories'
  | 'Books & Notes'
  | 'Other';

export type ItemStatus =
  | 'active'
  | 'matched'
  | 'pending_claim'
  | 'verified'
  | 'collected'
  | 'closed';

export type UserRole = 'student' | 'security' | 'admin';

export type TrustStatus = 'good' | 'flagged' | 'restricted';

export type ClaimStatus = 'pending' | 'approved' | 'rejected' | 'flagged' | 'collected';

export type RiskLevel = 'low' | 'medium' | 'high';

export type AuditAction =
  | 'AUTH_VERIFIED'
  | 'COLLEGE_EMAIL_VERIFIED'
  | 'ITEM_REPORTED'
  | 'CLAIM_SUBMITTED'
  | 'CLAIM_APPROVED'
  | 'CLAIM_REJECTED'
  | 'FRAUD_FLAGGED'
  | 'OTP_COLLECTED'
  | 'ROLE_UPDATED'
  | 'USER_RESTRICTED';

export interface CampusItem {
  id: string;
  title: string;
  type: ItemType;
  category: ItemCategory;
  location: string;
  building: string;
  dateOccurred: string;
  description: string;
  verificationPrompt: string;
  imageUrl: string;
  status: ItemStatus;
  visibility: 'campus';
  reporterUid: string;
  reporterAlias: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PrivateItemSecret {
  itemId: string;
  reporterUid: string;
  secretMark: string;
  serialNumber: string;
  createdAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  collegeEmail: string;
  collegeVerified: boolean;
  role: UserRole;
  trustStatus: TrustStatus;
  failedClaimsCount: number;
  activeClaimsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OwnershipClaim {
  id: string;
  itemId: string;
  itemTitle: string;
  itemType: ItemType;
  claimantUid: string;
  claimantName: string;
  claimantEmail: string;
  proofAnswer: string;
  status: ClaimStatus;
  riskLevel: RiskLevel;
  riskReason: string;
  collectionOtp: string;
  reviewedBy: string;
  reviewNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  action: AuditAction;
  actorUid: string;
  actorEmail: string;
  actorRole: UserRole;
  targetId: string;
  summary: string;
  severity: 'info' | 'warning' | 'critical';
  timestamp?: unknown;
}

export interface SmartMatchSuggestion {
  lostItem: CampusItem;
  foundItem: CampusItem;
  score: number;
  reasons: string[];
}

export const ITEM_CATEGORIES: ItemCategory[] = [
  'Electronics',
  'Bags & Backpacks',
  'Keys & ID Cards',
  'Drinkware & Accessories',
  'Books & Notes',
  'Other',
];

export const CAMPUS_BUILDINGS: string[] = [
  'Student Union Atrium',
  'Main Science Library',
  'Engineering Hall',
  'North Quad Pavilion',
  'Recreation & Athletics Center',
  'Arts & Humanities Commons',
];

// Blueprint-synchronized validation constants
export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  COLLEGE_EMAIL_PATTERN: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.(edu|ac\.[a-z]{2,})$/i,
  TITLE_MIN: 3,
  TITLE_MAX: 100,
  LOCATION_MIN: 2,
  LOCATION_MAX: 100,
  BUILDING_MIN: 2,
  BUILDING_MAX: 80,
  DESCRIPTION_MIN: 5,
  DESCRIPTION_MAX: 500,
  PROMPT_MAX: 160,
  SECRET_MIN: 2,
  SECRET_MAX: 300,
  SERIAL_MAX: 80,
  PROOF_MIN: 4,
  PROOF_MAX: 500,
  REVIEW_NOTE_MAX: 300,
  SUMMARY_MAX: 240,
  MAX_ACTIVE_CLAIMS: 3,
};

export const BOOTSTRAPPED_ADMIN_EMAIL = 'vrakash804@gmail.com';
