import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  KeyRound,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  XCircle,
} from 'lucide-react';
import {
  AuditLogEntry,
  OwnershipClaim,
  PrivateItemSecret,
  TrustStatus,
  UserProfile,
  UserRole,
} from '../types/campus';
import {
  approveCollegeEmailVerification,
  assignUserRole,
  fetchPrivateItemSecret,
  reviewClaimDecision,
  subscribeAllClaimsForSecurity,
  subscribeAllUsersForSecurity,
  subscribeAuditLogs,
  updateUserTrustStatus,
  verifyOtpAndCollect,
} from '../lib/firestoreService';

type SecuritySubTab = 'claims' | 'otp' | 'users' | 'audit';

interface SecurityDashboardProps {
  userProfile: UserProfile;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const date = (ts as { toDate: () => Date }).toDate();
    return date.toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return 'Recent';
}

export function SecurityDashboard({ userProfile, onNotify }: SecurityDashboardProps) {
  const [subTab, setSubTab] = useState<SecuritySubTab>('claims');
  const [claims, setClaims] = useState<OwnershipClaim[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedClaim, setSelectedClaim] = useState<OwnershipClaim | null>(null);
  const [privateSecret, setPrivateSecret] = useState<PrivateItemSecret | null>(null);
  const [loadingSecret, setLoadingSecret] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [logSearch, setLogSearch] = useState('');

  useEffect(() => {
    const unsubClaims = subscribeAllClaimsForSecurity((data) => {
      setClaims(data);
      setLoading(false);
    });
    const unsubUsers = subscribeAllUsersForSecurity((data) => setUsers(data));
    const unsubLogs = subscribeAuditLogs((data) => setLogs(data));

    return () => {
      unsubClaims();
      unsubUsers();
      unsubLogs();
    };
  }, []);

  const handleInspectClaim = async (claim: OwnershipClaim) => {
    setSelectedClaim(claim);
    setReviewNote(claim.reviewNote || '');
    setPrivateSecret(null);
    setLoadingSecret(true);
    try {
      const secret = await fetchPrivateItemSecret(claim.itemId);
      setPrivateSecret(secret);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load private verification record.');
    } finally {
      setLoadingSecret(false);
    }
  };

  const handleDecision = async (decision: 'approved' | 'rejected' | 'flagged') => {
    if (!selectedClaim) return;
    setBusyAction(true);
    try {
      const claimant = users.find((u) => u.uid === selectedClaim.claimantUid);
      const otp = await reviewClaimDecision(userProfile, selectedClaim, decision, reviewNote, claimant);
      if (decision === 'approved') {
        onNotify('success', `Claim approved. Collection OTP ${otp} issued to claimant.`);
      } else if (decision === 'flagged') {
        onNotify('success', 'Claim flagged as suspicious and account standing updated.');
      } else {
        onNotify('success', 'Claim rejected and logged to audit trail.');
      }
      setSelectedClaim(null);
      setPrivateSecret(null);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to save review decision.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCompleteOtp = async (claim: OwnershipClaim) => {
    const code = otpInputs[claim.id] || '';
    setBusyAction(true);
    try {
      await verifyOtpAndCollect(userProfile, claim, code);
      onNotify('success', `OTP verified. "${claim.itemTitle}" marked as collected.`);
      setOtpInputs((prev) => ({ ...prev, [claim.id]: '' }));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleTrustChange = async (target: UserProfile, trustStatus: TrustStatus) => {
    try {
      await updateUserTrustStatus(userProfile, target, trustStatus);
      onNotify('success', `Updated trust status for ${target.email} to ${trustStatus}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update trust status.');
    }
  };

  const handleRoleChange = async (target: UserProfile, role: UserRole) => {
    try {
      await assignUserRole(userProfile, target, role);
      onNotify('success', `Assigned ${role} role to ${target.email}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update role.');
    }
  };

  const handleApproveCollegeEmail = async (target: UserProfile) => {
    try {
      await approveCollegeEmailVerification(userProfile, target);
      onNotify('success', `Verified institutional email ${target.collegeEmail}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not verify campus email.');
    }
  };

  const pendingClaimsCount = claims.filter((c) => c.status === 'pending' || c.status === 'flagged').length;
  const approvedPickups = claims.filter((c) => c.status === 'approved');
  const filteredLogs = logs.filter((log) => {
    if (!logSearch.trim()) return true;
    const q = logSearch.toLowerCase();
    return (
      log.action.toLowerCase().includes(q) ||
      log.actorEmail.toLowerCase().includes(q) ||
      log.summary.toLowerCase().includes(q)
    );
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#B4B6B7]/45 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F6B4F]">
            {userProfile.role === 'admin' ? 'Campus Admin & Security Console' : 'Campus Security Console'}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#292D32]">
            Ownership Verification &amp; Custody Control
          </h2>
        </div>

        {/* Sub-navigation segmented tabs */}
        <div className="flex flex-wrap gap-1 rounded-lg border border-[#B4B6B7]/50 bg-[#FFFFFF] p-1">
          {(
            [
              { id: 'claims', label: `Claims Queue (${pendingClaimsCount})` },
              { id: 'otp', label: `OTP Handover (${approvedPickups.length})` },
              { id: 'users', label: `Access & Fraud (${users.length})` },
              { id: 'audit', label: `Audit Logs (${logs.length})` },
            ] as { id: SecuritySubTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                subTab === tab.id
                  ? 'bg-[#292D32] text-white'
                  : 'text-[#292D32]/75 hover:bg-[#F8F9F7] hover:text-[#292D32]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-tab 1: Claims Queue */}
      {subTab === 'claims' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 overflow-hidden rounded-xl border border-[#B4B6B7]/60 bg-[#FFFFFF]">
            <div className="border-b border-[#B4B6B7]/40 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-[#292D32]">Submitted Verification Claims</h3>
            </div>
            {loading ? (
              <div className="space-y-3 p-5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 animate-pulse rounded-lg bg-[#F8F9F7]" />
                ))}
              </div>
            ) : claims.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#292D32]/65">No claims recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#B4B6B7]/35 bg-[#F8F9F7] text-[#292D32]/70">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Item</th>
                      <th className="px-4 py-3 font-semibold">Claimant</th>
                      <th className="px-4 py-3 font-semibold">Risk</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#B4B6B7]/30">
                    {claims.map((claim) => (
                      <tr
                        key={claim.id}
                        className={`transition-colors duration-150 hover:bg-[#168E6A]/[0.05] ${
                          selectedClaim?.id === claim.id ? 'bg-[#168E6A]/[0.07]' : ''
                        }`}
                      >
                        <td className="px-4 py-3 font-medium text-[#292D32]">
                          <div className="max-w-[180px] truncate">{claim.itemTitle}</div>
                        </td>
                        <td className="px-4 py-3 text-[#292D32]/75">
                          <div className="max-w-[150px] truncate">{claim.claimantEmail}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-semibold capitalize ${
                              claim.riskLevel === 'high'
                                ? 'text-[#292D32] underline decoration-[#FBB03B] decoration-2'
                                : claim.riskLevel === 'medium'
                                  ? 'text-[#292D32]/85'
                                  : 'text-[#0F6B4F]'
                            }`}
                          >
                            {claim.riskLevel}
                          </span>
                        </td>
                        <td className="px-4 py-3 capitalize text-[#292D32]/85">{claim.status}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleInspectClaim(claim)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#B4B6B7]/70 px-2.5 py-1 text-xs font-semibold text-[#292D32] transition-colors hover:border-[#168E6A] hover:text-[#168E6A]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right side: Private verification comparator */}
          <div
            data-no-spark="true"
            className="lg:col-span-5 rounded-xl border border-[#B4B6B7]/60 bg-[#FFFFFF] p-5"
          >
            {!selectedClaim ? (
              <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
                <Lock className="h-7 w-7 text-[#B4B6B7]" />
                <p className="mt-3 text-sm font-semibold text-[#292D32]">
                  Select a claim to inspect private custody records
                </p>
                <p className="mt-1 max-w-xs text-xs text-[#292D32]/65">
                  Private item serials and distinguishing marks are loaded only on demand for
                  authorized Campus Security officers.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border-b border-[#B4B6B7]/35 pb-3">
                  <p className="text-xs font-semibold text-[#0F6B4F]">Private Record Comparison</p>
                  <h4 className="mt-0.5 text-base font-semibold text-[#292D32]">
                    {selectedClaim.itemTitle}
                  </h4>
                  <p className="mt-0.5 text-xs text-[#292D32]/70">
                    Claimant: {selectedClaim.claimantName} ({selectedClaim.claimantEmail})
                  </p>
                </div>

                <div className="rounded-lg border border-[#168E6A]/30 bg-[#168E6A]/6 p-3.5 text-xs">
                  <p className="font-semibold text-[#0F6B4F]">
                    Private Custody Secret (Locked Subcollection)
                  </p>
                  {loadingSecret ? (
                    <p className="mt-1.5 text-[#292D32]/65">Loading encrypted record...</p>
                  ) : privateSecret ? (
                    <div className="mt-1.5 space-y-1 text-[#292D32]">
                      <p>{privateSecret.secretMark}</p>
                      {privateSecret.serialNumber && (
                        <p className="font-mono-tabular text-[11px] text-[#292D32]/80">
                          Serial / Code: {privateSecret.serialNumber}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-[#292D32]/65">No private secret record attached.</p>
                  )}
                </div>

                <div className="rounded-lg border border-[#B4B6B7]/50 bg-[#F8F9F7] p-3.5 text-xs">
                  <p className="font-semibold text-[#292D32]">Claimant Submitted Proof</p>
                  <p className="mt-1.5 text-[#292D32]/85">{selectedClaim.proofAnswer}</p>
                  <p className="mt-2 text-[11px] text-[#292D32]/70">
                    Fraud Assessment: <strong className="capitalize">{selectedClaim.riskLevel}</strong> ·{' '}
                    {selectedClaim.riskReason}
                  </p>
                </div>

                <div>
                  <label htmlFor="sec-review-note" className="block text-xs font-semibold text-[#292D32]">
                    Officer Review Note
                  </label>
                  <input
                    id="sec-review-note"
                    type="text"
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Record verification reasoning..."
                    className="mt-1.5 w-full rounded-lg border border-[#B4B6B7] px-3 py-2 text-xs text-[#292D32] focus:border-[#168E6A] focus:outline-none"
                  />
                </div>

                {selectedClaim.status === 'pending' || selectedClaim.status === 'flagged' ? (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => handleDecision('approved')}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#168E6A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0F6B4F] disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve + OTP
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => handleDecision('rejected')}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#292D32] hover:bg-[#F8F9F7] disabled:opacity-60"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => handleDecision('flagged')}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#FBB03B] px-3 py-2 text-xs font-semibold text-[#292D32] hover:bg-[#FBB03B]/85 disabled:opacity-60"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Flag Fraud
                    </button>
                  </div>
                ) : (
                  <p className="text-xs font-medium text-[#292D32]/70">
                    Current claim status: <strong className="capitalize">{selectedClaim.status}</strong>
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-tab 2: OTP Collection Desk */}
      {subTab === 'otp' && (
        <div
          data-no-spark="true"
          className="rounded-xl border border-[#B4B6B7]/60 bg-[#FFFFFF] p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5 border-b border-[#B4B6B7]/35 pb-3">
            <KeyRound className="h-5 w-5 text-[#168E6A]" />
            <div>
              <h3 className="text-base font-semibold text-[#292D32]">
                OTP-Secured Item Handover Desk
              </h3>
              <p className="text-xs text-[#292D32]/70">
                Verify the claimant’s 6-digit single-use OTP in person before releasing physical custody.
              </p>
            </div>
          </div>

          {approvedPickups.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#292D32]/65">
              No claims are currently awaiting physical OTP pickup.
            </p>
          ) : (
            <div className="divide-y divide-[#B4B6B7]/35">
              {approvedPickups.map((claim) => (
                <div
                  key={claim.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#292D32]">{claim.itemTitle}</p>
                    <p className="mt-0.5 text-xs text-[#292D32]/70">
                      Claimant: {claim.claimantName} ({claim.claimantEmail})
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      aria-label={`Enter 6-digit OTP for ${claim.itemTitle}`}
                      value={otpInputs[claim.id] || ''}
                      onChange={(e) =>
                        setOtpInputs((prev) => ({ ...prev, [claim.id]: e.target.value }))
                      }
                      placeholder="6-digit OTP"
                      className="font-mono-tabular w-36 rounded-lg border border-[#B4B6B7] px-3 py-2 text-center text-sm tracking-[0.18em] text-[#292D32] focus:border-[#168E6A] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => handleCompleteOtp(claim)}
                      className="rounded-lg bg-[#168E6A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F6B4F] disabled:opacity-60"
                    >
                      Verify &amp; Release
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 3: Users, Fraud Protection & RBAC */}
      {subTab === 'users' && (
        <div className="overflow-hidden rounded-xl border border-[#B4B6B7]/60 bg-[#FFFFFF]">
          <div className="flex items-center justify-between border-b border-[#B4B6B7]/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <UserCog className="h-4.5 w-4.5 text-[#168E6A]" />
              <h3 className="text-sm font-semibold text-[#292D32]">
                Verified Campus Accounts &amp; Fraud Restrictions
              </h3>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#B4B6B7]/35 bg-[#F8F9F7] text-[#292D32]/70">
                <tr>
                  <th className="px-4 py-3 font-semibold">Member</th>
                  <th className="px-4 py-3 font-semibold">Campus Email</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold text-right">Failed / Active</th>
                  <th className="px-4 py-3 font-semibold">Trust Standing</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B4B6B7]/30">
                {users.map((u) => (
                  <tr key={u.uid} className="transition-colors hover:bg-[#168E6A]/[0.04]">
                    <td className="px-4 py-3 font-medium text-[#292D32]">{u.displayName}</td>
                    <td className="px-4 py-3 text-[#292D32]/75">
                      {u.collegeEmail || u.email}
                      {u.collegeVerified && (
                        <span className="ml-1.5 text-[11px] font-semibold text-[#0F6B4F]">
                          (Verified)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {userProfile.role === 'admin' && u.uid !== userProfile.uid ? (
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.role}
                          onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                          className="rounded border border-[#B4B6B7] bg-[#FFFFFF] px-2 py-1 text-xs text-[#292D32]"
                        >
                          <option value="student">student</option>
                          <option value="security">security</option>
                          <option value="admin">admin</option>
                        </select>
                      ) : (
                        <span className="capitalize font-semibold text-[#292D32]">{u.role}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-[#292D32]">
                      {u.failedClaimsCount} / {u.activeClaimsCount}
                    </td>
                    <td className="px-4 py-3 capitalize">
                      <span
                        className={`font-semibold ${
                          u.trustStatus === 'good' ? 'text-[#0F6B4F]' : 'text-[#292D32]'
                        }`}
                      >
                        {u.trustStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {u.collegeEmail && !u.collegeVerified && (
                          <button
                            type="button"
                            onClick={() => handleApproveCollegeEmail(u)}
                            className="rounded-md bg-[#168E6A] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#0F6B4F]"
                          >
                            Verify .edu
                          </button>
                        )}
                        {u.uid !== userProfile.uid && (
                          <button
                            type="button"
                            onClick={() =>
                              handleTrustChange(
                                u,
                                u.trustStatus === 'restricted' ? 'good' : 'restricted'
                              )
                            }
                            className="rounded-md border border-[#B4B6B7]/70 px-2.5 py-1 text-xs font-semibold text-[#292D32] hover:border-[#292D32]"
                          >
                            {u.trustStatus === 'restricted' ? 'Restore Access' : 'Restrict Claims'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-tab 4: Immutable Audit Logs */}
      {subTab === 'audit' && (
        <div className="overflow-hidden rounded-xl border border-[#B4B6B7]/60 bg-[#FFFFFF]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B4B6B7]/40 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4.5 w-4.5 text-[#168E6A]" />
              <h3 className="text-sm font-semibold text-[#292D32]">
                Append-Only Security &amp; Custody Audit Trail
              </h3>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#292D32]/50" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Filter logs by action or email..."
                className="rounded-lg border border-[#B4B6B7] bg-[#F8F9F7] py-1.5 pl-8 pr-3 text-xs text-[#292D32] focus:border-[#168E6A] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#B4B6B7]/35 bg-[#F8F9F7] text-[#292D32]/70">
                <tr>
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">Event</th>
                  <th className="px-4 py-3 font-semibold">Actor</th>
                  <th className="px-4 py-3 font-semibold">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B4B6B7]/30">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="transition-colors hover:bg-[#168E6A]/[0.04]">
                    <td className="px-4 py-3 font-mono-tabular whitespace-nowrap text-[#292D32]/70">
                      {formatTimestamp(log.timestamp)}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular whitespace-nowrap font-medium text-[#292D32]">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 text-[#292D32]/75">
                      {log.actorEmail} ({log.actorRole})
                    </td>
                    <td className="px-4 py-3 text-[#292D32]">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
