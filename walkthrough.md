# Security Summary

**Reviewed Files**: 17
**Issues Resolved**: 6 (plus 1 key restriction follow-up in Google Cloud Console)

### Key Classification: `firebase-applet-config.json` (Line 4)
- **Key Found**: `AIzaSyD8ufw_6E1OeLzvXKN8cFjf4QWbTkzt2hk`
- **Classification**: **Public Firebase Web Client API Key** for Firebase project `gen-lang-client-0582761980` (`authDomain: gen-lang-client-0582761980.firebaseapp.com`, `appId: 1:570404476069:web:fd658ae7aad1c1ccd1a94c`). It is **not** a confidential Gemini API key or service account private key.
- **Exposure Risk & Control**: Firebase Web API keys are intentionally included in browser bundles so Firebase Auth and Firestore clients can identify your project, and security is enforced by **Firebase Authentication + Firestore Security Rules**. However, if that same Google Cloud project has other APIs enabled (such as the Gemini / Generative Language API) without API restrictions, an unrestricted `AIza...` key could be misused against those APIs. **Status: Needs Follow-Up** to add HTTP Referrer and API restrictions in Google Cloud Console.

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Institutional Email Spoofing | `src/components/AuthModal.tsx`, `firestore.rules` | 216–234 | Client UI displayed a self-generated verification code in the browser DOM and let any user set `collegeVerified: true` for arbitrary `.edu` addresses. | High | Fixed | Removed client-side code self-certification; `firestore.rules` now restricts `collegeVerified: true` strictly to matching verified `.edu`/`.ac.*` Google Auth tokens or Campus Security approval in `SecurityDashboard`. |
| Claim Limit & Status Bypass | `firestore.rules` | 299–310, 356–395 | Users without a `users/{uid}` document or standalone batch callers could flip items to `pending_claim` or bypass the 3-claim cap and self-claim checks. | High | Fixed | Enforced `exists(/users/{uid})`, `getAfter` atomic `activeClaimsCount + 1` checks on both `claims` creation and `pending_claim` updates, blocked claiming closed/collected items, and blocked non-staff self-claims. |
| Audit Email Spoofing | `firestore.rules` | 401–404 | `audit_logs` validated `actorUid` but allowed arbitrary `actorEmail` values in new log entries. | Medium | Fixed | Enforced `incoming().actorEmail == request.auth.token.email` on every `audit_logs` creation. |
| Storage Rules Gap | `storage.rules` | 1–8 | Firebase Storage rules were absent from the repository while `storageBucket` was configured. | Medium | Fixed | Added default-deny `storage.rules` (`allow read, write: if false;`) blocking unauthenticated or unauthorized Cloud Storage access. |
| OTP Note Overflow & Role Sync | `src/lib/firestoreService.ts` | 109, 601 | Concatenating `"Handover verified via OTP"` onto a long `reviewNote` could exceed the 300-character rule limit; `ensureUserProfile` only elevated `admin` from `staff_roles` on repeat logins. | Low | Fixed | Clamped concatenated handover notes to 300 characters and synced both `security` and `admin` roles from `staff_roles`. |
| Git Ignore & Secret Boundaries | `.gitignore`, `.env.example` | 1–27 | `.gitignore` did not explicitly exclude service account JSONs, private keys, or Firebase debug files; `.env.example` used dummy placeholder strings. | Medium | Fixed | Hardened `.gitignore` against credential files and `.env.*` secrets, and set clean server-only placeholders in `.env.example`. |
| Google Cloud API Key Restriction | `firebase-applet-config.json` | 4 | GitHub secret scanning flagged the Firebase Web Client API key (`AIzaSy...`). No confidential Gemini/server keys were found in frontend code. | Medium | Needs Follow-Up | Preserved the required Firebase client config; restrict the key to your app domains and Firebase APIs only in Google Cloud Console (or rotate if an older key had unrestricted Gemini access). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Confidential Server Keys | `.env.example`, `src/` | Zero confidential Gemini, Stripe, or Admin SDK keys exist in client code or bundles. Server secrets belong exclusively in `process.env` via AI Studio Secrets. |
| Private Ownership Verification | `firestore.rules`, `src/lib/firestoreService.ts` | Hidden distinguishing marks and serial numbers live exclusively in `items/{itemId}/private_secrets/verification`, readable only by the reporter and Campus Security/Admin—never returned in catalog queries or `HoloCard` props. |
| Role-Based Access Control | `firestore.rules`, `src/components/SecurityDashboard.tsx` | Authoritative roles are verified against `staff_roles/{uid}` (and bootstrapped verified admin email) in Firestore rules; users cannot self-assign `security` or `admin` roles. |
| XSS & Safe Rendering | `src/components/*.tsx`, `src/App.tsx` | All user-controlled strings render through React's safe text bindings (`innerHTML` and `dangerouslySetInnerHTML` are absent). |
| Transitive Dependencies | `package.json`, `bun.lock` | `bun audit` found 0 direct runtime vulnerabilities and 1 transitive advisory in `@grpc/grpc-js` under `@firebase/firestore` (Node.js transport only; unused in browser runtime). |

---

## PoC Verification

### 1. Institutional `.edu` Email Self-Verification Bypass
#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Verification / Trust Flag Forgery |
| Impact | High |
| Affected File | `firestore.rules:215-248`, `src/components/AuthModal.tsx:35-65` |
| Test Scenario | User signed in with `attacker@gmail.com` attempts an `updateDoc` on `users/{uid}` with `{ collegeEmail: "dean@harvard.edu", collegeVerified: true }`. |

#### How It Was Fixed
Removed the client-side verification code prompt from `AuthModal.tsx` and restricted `users/{userId}` updates in `firestore.rules` so an owner can never set `collegeVerified: true` unless `request.auth.token.email` itself matches `incoming().collegeEmail` and passes `isInstitutionalEmail()`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Signed-in `@gmail.com` user submits `updateDoc` with `collegeEmail: "dean@harvard.edu"`, `collegeVerified: true`. | Write reaches Firestore `users/{userId}` update rule |
| 2 | `firestore.rules:223-233` checks whether `incoming().collegeVerified == false` or `incoming().collegeEmail == request.auth.token.email`. | `"dean@harvard.edu" != "attacker@gmail.com"` and `collegeVerified` is `true` |
| 3 | Final result | **Rejected (`PERMISSION_DENIED`)** |

#### Conclusion
**Fix Verified** — Non-`.edu` accounts can submit an institutional email only in a pending state (`collegeVerified: false`) until Campus Security verifies their Student ID.

---

### 2. Active Claim Limit & Item Status Lockout Bypass
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Atomicity Check / State Manipulation |
| Impact | High |
| Affected File | `firestore.rules:300-314`, `firestore.rules:356-399` |
| Test Scenario | Restricted or at-limit user attempts to create a 4th claim in `claims/{claimId}` without incrementing `users/{uid}.activeClaimsCount`, or flips another user's item to `pending_claim` standalone. |

#### How It Was Fixed
Added `exists(/users/{uid})` and `getAfter(/users/{uid}).data.activeClaimsCount == get(/users/{uid}).data.activeClaimsCount + 1` checks to both `claims` `allow create` and `items` `pending_claim` `allow update` rules, plus reporter self-claim blocking.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User with `activeClaimsCount: 3` (or omitting the atomic counter update) submits `setDoc` on `claims/{claimId}`. | Write reaches `claims/{claimId}` create rule |
| 2 | `firestore.rules:379-382` evaluates `activeClaimsCount < 3` and `getAfter(...).activeClaimsCount == activeClaimsCount + 1`. | Condition fails (`3 < 3` is false; standalone write fails `getAfter`) |
| 3 | Final result | **Rejected (`PERMISSION_DENIED`)** |

#### Conclusion
**Fix Verified** — Claim creation, item `pending_claim` transitions, and the 3-claim fraud cap are now atomically coupled in Firestore rules.

---

### 3. Audit Log Email Spoofing
#### Summary
| Field | Value |
|---|---|
| Issue Type | Identity Spoofing in Audit Trail |
| Impact | Medium |
| Affected File | `firestore.rules:415-422` |
| Test Scenario | Signed-in student writes `audit_logs/{logId}` with `actorUid: auth.uid` and `actorEmail: "admin@campus.edu"`. |

#### How It Was Fixed
Added `incoming().actorEmail == request.auth.token.email` to `audit_logs` `allow create` in `firestore.rules`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Student submits `setDoc` on `audit_logs/{logId}` with spoofed `actorEmail`. | Write reaches `audit_logs` create rule |
| 2 | `firestore.rules:420` compares `incoming().actorEmail == request.auth.token.email`. | Spoofed email does not match verified Firebase token email |
| 3 | Final result | **Rejected (`PERMISSION_DENIED`)** |

#### Conclusion
**Fix Verified** — Audit log entries are cryptographically bound to the authenticated user's verified token email and `request.time`.
