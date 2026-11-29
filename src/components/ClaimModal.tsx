import React, { useState } from 'react';
import { AlertTriangle, Lock, ShieldCheck, X } from 'lucide-react';
import { CampusItem, OwnershipClaim, UserProfile, VALIDATION_LIMITS } from '../types/campus';
import { submitOwnershipClaim } from '../lib/firestoreService';

interface ClaimModalProps {
  item: CampusItem | null;
  onClose: () => void;
  userProfile: UserProfile | null;
  existingClaims: OwnershipClaim[];
  onRequireAuth: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function ClaimModal({
  item,
  onClose,
  userProfile,
  existingClaims,
  onRequireAuth,
  onNotify,
}: ClaimModalProps) {
  const [proofAnswer, setProofAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!item) return null;

  const isRestricted = userProfile?.trustStatus === 'restricted';
  const atLimit = (userProfile?.activeClaimsCount ?? 0) >= VALIDATION_LIMITS.MAX_ACTIVE_CLAIMS;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) {
      onRequireAuth();
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await submitOwnershipClaim(userProfile, item, proofAnswer, existingClaims);
      onNotify(
        'success',
        'Private ownership claim submitted. Campus Security will verify and issue your pickup OTP.'
      );
      setProofAnswer('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit claim.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-no-spark="true"
      data-sensitive="true"
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#292D32]/50 p-4 backdrop-blur-[2px]"
    >
      <div className="cf-modal-enter w-full max-w-lg rounded-xl border border-[#B4B6B7]/70 bg-[#FFFFFF] p-6 shadow-[0_20px_45px_-12px_rgba(41,45,50,0.22)]">
        <div className="flex items-start justify-between gap-4 border-b border-[#B4B6B7]/35 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#168E6A]/10 text-[#168E6A]">
              <Lock className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 id="claim-modal-title" className="text-base font-semibold text-[#292D32]">
                Private Ownership Verification
              </h2>
              <p className="text-xs text-[#292D32]/65">
                {item.title} · {item.building}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close claim dialog"
            className="rounded-lg p-1.5 text-[#292D32]/60 hover:bg-[#F8F9F7] hover:text-[#292D32]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="rounded-lg border border-[#B4B6B7]/45 bg-[#F8F9F7] p-3.5 text-xs text-[#292D32]/85">
            <p className="font-semibold text-[#292D32]">Verification Prompt</p>
            <p className="mt-1 leading-relaxed">
              {item.verificationPrompt ||
                'Describe unique distinguishing marks, hidden contents, serial numbers, or purchase proof.'}
            </p>
          </div>

          {userProfile && (isRestricted || atLimit) && (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#FBB03B] bg-[#FBB03B]/15 p-3.5 text-xs text-[#292D32]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#292D32]" />
              <div>
                <p className="font-semibold">
                  {isRestricted
                    ? 'Claim Privileges Temporarily Restricted'
                    : 'Active Claim Limit Reached (3/3)'}
                </p>
                <p className="mt-0.5 text-[#292D32]/80">
                  {isRestricted
                    ? 'Multiple mismatched claims triggered fraud protection. Visit Campus Security with your Student ID.'
                    : 'Wait for a pending claim review before submitting another verification request.'}
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#FBB03B] bg-[#FBB03B]/15 px-3.5 py-2.5 text-xs font-medium text-[#292D32]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="claim-proof-input" className="block text-xs font-semibold text-[#292D32]">
                Your Private Ownership Proof
              </label>
              <textarea
                id="claim-proof-input"
                rows={4}
                required
                minLength={VALIDATION_LIMITS.PROOF_MIN}
                maxLength={VALIDATION_LIMITS.PROOF_MAX}
                disabled={isRestricted || atLimit}
                value={proofAnswer}
                onChange={(e) => setProofAnswer(e.target.value)}
                placeholder="Provide exact markings, serial characters, or inner contents known only to the owner."
                className="mt-1.5 w-full rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#292D32] focus:border-[#168E6A] focus:outline-none disabled:bg-[#F8F9F7]"
              />
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#292D32]/65">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#168E6A]" />
                  Encrypted in private claims queue · Never visible to other users
                </span>
                {userProfile && (
                  <span className="tabular-nums">
                    Active claims: {userProfile.activeClaimsCount}/{VALIDATION_LIMITS.MAX_ACTIVE_CLAIMS}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[#B4B6B7]/35 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#B4B6B7] px-4 py-2 text-xs font-semibold text-[#292D32] hover:bg-[#F8F9F7]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || isRestricted || atLimit}
                className="rounded-lg bg-[#168E6A] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0F6B4F] disabled:opacity-50"
              >
                {submitting ? 'Submitting Proof...' : 'Submit Private Claim'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
