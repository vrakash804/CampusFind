# CampusFind Security Specification

## 1. Data Invariants
1. **Zero Public PII or Private Ownership Secrets**: `items/{itemId}` documents never store user emails, phone numbers, serial numbers, or hidden distinguishing marks. Private verification details are stored strictly in `items/{itemId}/private_secrets/{secretId}` and readable only by the reporter, Campus Security, or Admins.
2. **No Self-Assigned Roles**: Users cannot create or update their `role` to `security` or `admin` in `users/{userId}` or `staff_roles/{userId}`. Only the bootstrapped admin (`vrakash804@gmail.com` with `email_verified == true`) or an existing `admin` in `staff_roles` can assign roles.
3. **Ownership & Claim Isolation**: A user can only list or read `claims/{claimId}` where `resource.data.claimantUid == request.auth.uid`, unless they are verified Campus Security or Admin.
4. **Terminal State & Action-Scoped Updates**: Collected claims (`status == 'collected'`) and closed/collected items cannot be mutated by non-admin users. Only Security/Admin can set `collectionOtp`, `status: 'approved'`, `status: 'rejected'`, `status: 'flagged'`, or `status: 'collected'`.
5. **Append-Only Audit Logs**: `audit_logs/{logId}` entries cannot be updated or deleted by any user, and timestamps must match `request.time`.
6. **Fraud Restriction Enforcement**: Users whose `users/{uid}.trustStatus == 'restricted'` or `activeClaimsCount >= 3` are blocked from creating new claims at the rules layer.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Role Escalation on Create**: Student creates `/users/uid1` with `role: "admin"` and `trustStatus: "good"`.
2. **Shadow Role Escalation on Update**: Student updates `/users/uid1` adding `role: "security"` or resetting `failedClaimsCount: 0`.
3. **Unverified Email Spoofing**: Request with `email: "vrakash804@gmail.com"` and `email_verified: false` attempts to read `/audit_logs` or write `/staff_roles/x`.
4. **Private Secret Scraping**: Non-reporter student attempts `get` on `/items/item1/private_secrets/verification`.
5. **Claim Enumeration**: Student attempts `list` on `/claims` without `where('claimantUid', '==', uid)`.
6. **Cross-User Claim Inspection**: Student A attempts `get` on `/claims/claimOwnedByStudentB` to read `proofAnswer` or `collectionOtp`.
7. **Self-Approval / OTP Forgery**: Student updates their own `/claims/claim1` to `status: "approved"` and `collectionOtp: "123456"`.
8. **Shadow Field Injection on Item**: User creates `/items/item1` with an extra undeclared field `secretAnswer: "blue scratch"`.
9. **Path ID Poisoning**: User attempts to write `/items/` with a 200-char or slash-containing `itemId`.
10. **Restricted Account Claim Bypass**: User with `users/{uid}.trustStatus == "restricted"` attempts to create `/claims/claim2`.
11. **Timestamp Forgery**: User creates `/audit_logs/log1` with a backdated `timestamp` instead of `request.time`.
12. **Audit Log Tampering**: Even an Admin attempts `update` or `delete` on `/audit_logs/log1`.
