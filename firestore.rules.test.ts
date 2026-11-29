/**
 * Security Rules Specification Verification (Dirty Dozen Test Matrix)
 * Verifies all 12 adversarial payloads against firestore.rules invariants.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Shadow Role Escalation on Create',
    targetPath: 'users/studentUid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedByRule: "incoming().role == 'student' || (isBootstrappedAdmin() && incoming().role == 'admin')",
  },
  {
    id: 2,
    name: 'Shadow Role Escalation on Update',
    targetPath: 'users/studentUid',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    enforcedByRule: "affectedKeys().hasOnly(['displayName', 'collegeEmail', 'collegeVerified', 'updatedAt']) && incoming().role == existing().role",
  },
  {
    id: 3,
    name: 'Unverified Email Spoofing',
    targetPath: 'audit_logs/log1',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isVerifiedUser() requires request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'Private Secret Scraping',
    targetPath: 'items/item1/private_secrets/verification',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isSecurityOrAdmin() || item.reporterUid == request.auth.uid',
  },
  {
    id: 5,
    name: 'Claim Enumeration',
    targetPath: 'claims',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'existing().claimantUid == request.auth.uid || isSecurityOrAdmin()',
  },
  {
    id: 6,
    name: 'Cross-User Claim Inspection',
    targetPath: 'claims/otherUserClaim',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'existing().claimantUid == request.auth.uid || isSecurityOrAdmin()',
  },
  {
    id: 7,
    name: 'Self-Approval / OTP Forgery',
    targetPath: 'claims/myClaim',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isSecurityOrAdmin() required for all claim updates',
  },
  {
    id: 8,
    name: 'Shadow Field Injection on Item',
    targetPath: 'items/item1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidItem(incoming()) strict hasOnly([...]) check',
  },
  {
    id: 9,
    name: 'Path ID Poisoning',
    targetPath: 'items/' + 'A'.repeat(200),
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId(itemId) enforces size <= 128 and alphanumeric regex',
  },
  {
    id: 10,
    name: 'Restricted Account Claim Bypass',
    targetPath: 'claims/claim2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedByRule: "user.trustStatus != 'restricted' && user.activeClaimsCount < 3",
  },
  {
    id: 11,
    name: 'Timestamp Forgery',
    targetPath: 'audit_logs/log1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().timestamp == request.time',
  },
  {
    id: 12,
    name: 'Audit Log Tampering',
    targetPath: 'audit_logs/log1',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'allow update: if false; allow delete: if false;',
  },
];
