import { CheckCircle2, Clock, KeyRound, ShieldAlert } from 'lucide-react';
import { OwnershipClaim, UserProfile } from '../types/campus';

interface ClaimsViewProps {
  userProfile: UserProfile | null;
  claims: OwnershipClaim[];
  onRequireAuth: () => void;
  onBrowseItems: () => void;
}

export function ClaimsView({
  userProfile,
  claims,
  onRequireAuth,
  onBrowseItems,
}: ClaimsViewProps) {
  if (!userProfile) {
    return (
      <section className="mx-auto max-w-3xl rounded-xl border border-[#B4B6B7]/55 bg-[#FFFFFF] p-10 text-center">
        <KeyRound className="mx-auto h-8 w-8 text-[#168E6A]" />
        <h2 className="mt-4 text-xl font-semibold text-[#292D32]">
          Sign In to View Your Verification Claims
        </h2>
        <p className="mt-2 text-sm text-[#292D32]/75">
          Private ownership proofs and 6-digit OTP collection passes are accessible only to the
          authenticated claimant.
        </p>
        <button
          type="button"
          data-no-spark="true"
          onClick={onRequireAuth}
          className="mt-6 rounded-lg bg-[#168E6A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F6B4F]"
        >
          Sign In with Campus Account
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#B4B6B7]/40 pb-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#292D32]">
            My Claims &amp; OTP Collection Passes
          </h2>
          <p className="mt-1 text-sm text-[#292D32]/70">
            Track private verification reviews and retrieve single-use pickup codes for approved items.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#292D32]/75 tabular-nums">
          <span>
            Active Limit: <strong className="text-[#292D32]">{userProfile.activeClaimsCount}/3</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Account Standing:{' '}
            <strong
              className={
                userProfile.trustStatus === 'good' ? 'text-[#0F6B4F]' : 'text-[#292D32]'
              }
            >
              {userProfile.trustStatus === 'good'
                ? 'Verified Standing'
                : userProfile.trustStatus === 'flagged'
                  ? 'Under Review'
                  : 'Restricted'}
            </strong>
          </span>
        </div>
      </div>

      {claims.length === 0 ? (
        <div className="rounded-xl border border-[#B4B6B7]/55 bg-[#FFFFFF] p-12 text-center">
          <p className="text-base font-semibold text-[#292D32]">No ownership claims submitted yet</p>
          <p className="mt-1.5 text-sm text-[#292D32]/70">
            Browse active campus lost &amp; found listings to verify ownership of a matching item.
          </p>
          <button
            type="button"
            onClick={onBrowseItems}
            className="mt-5 rounded-lg bg-[#168E6A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0F6B4F]"
          >
            Browse Campus Items
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {claims.map((claim) => (
            <article
              key={claim.id}
              className="rounded-xl border border-[#B4B6B7]/60 bg-[#FFFFFF] p-5 transition-colors hover:border-[#B4B6B7]"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#292D32]/65">
                    <span className="font-medium uppercase tracking-wide">
                      {claim.itemType === 'found' ? 'Found Item Claim' : 'Lost Item Lead'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{claim.id}</span>
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-[#292D32]">{claim.itemTitle}</h3>
                </div>

                <div className="flex items-center gap-2 text-xs font-semibold">
                  {claim.status === 'approved' && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#168E6A]/12 px-2.5 py-1 text-[#0F6B4F]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approved · Ready for Pickup
                    </span>
                  )}
                  {claim.status === 'pending' && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FBB03B]/25 px-2.5 py-1 text-[#292D32]">
                      <Clock className="h-3.5 w-3.5" />
                      Pending Security Review
                    </span>
                  )}
                  {claim.status === 'collected' && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#292D32]/10 px-2.5 py-1 text-[#292D32]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#168E6A]" />
                      Collected &amp; Closed
                    </span>
                  )}
                  {(claim.status === 'rejected' || claim.status === 'flagged') && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FBB03B]/30 px-2.5 py-1 text-[#292D32]">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {claim.status === 'flagged' ? 'Flagged for Review' : 'Verification Declined'}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 border-t border-[#B4B6B7]/30 pt-3.5 text-sm text-[#292D32]/80">
                <p className="text-xs font-semibold text-[#292D32]/65">Submitted Proof</p>
                <p className="mt-1">{claim.proofAnswer}</p>
                {claim.reviewNote && (
                  <p className="mt-2 text-xs text-[#292D32]/70">
                    <span className="font-semibold text-[#292D32]">Security Note:</span> {claim.reviewNote}
                  </p>
                )}
              </div>

              {claim.status === 'approved' && claim.collectionOtp && (
                <div
                  data-no-spark="true"
                  className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#168E6A]/40 bg-[#168E6A]/8 p-4"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#0F6B4F]">
                      One-Time Collection OTP
                    </p>
                    <p className="mt-0.5 text-xs text-[#292D32]/75">
                      Present this 6-digit PIN and your Student ID at the Student Union Security Desk.
                    </p>
                  </div>
                  <div className="font-mono-tabular rounded-lg border border-[#168E6A]/30 bg-[#FFFFFF] px-4 py-2 text-xl font-semibold tracking-[0.22em] text-[#292D32]">
                    {claim.collectionOtp}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
