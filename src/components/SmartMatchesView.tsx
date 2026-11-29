import { ArrowRight, Sparkles } from 'lucide-react';
import { CampusItem, SmartMatchSuggestion } from '../types/campus';
import { HoloCard } from './HoloCard';
import { ItemImage } from './ItemImage';

interface SmartMatchesViewProps {
  matches: SmartMatchSuggestion[];
  onClaimItem: (item: CampusItem) => void;
  onBrowseAll: () => void;
}

export function SmartMatchesView({
  matches,
  onClaimItem,
  onBrowseAll,
}: SmartMatchesViewProps) {
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#B4B6B7]/40 pb-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#292D32]">
            Smart Item Matching
          </h2>
          <p className="mt-1 text-sm text-[#292D32]/70">
            Automated cross-matching between active lost reports and found property in custody, using
            only public catalog attributes.
          </p>
        </div>
        <button
          type="button"
          onClick={onBrowseAll}
          className="text-xs font-semibold text-[#168E6A] hover:underline"
        >
          View Full Campus Catalog
        </button>
      </div>

      {matches.length === 0 ? (
        <div className="rounded-xl border border-[#B4B6B7]/55 bg-[#FFFFFF] p-12 text-center">
          <Sparkles className="mx-auto h-7 w-7 text-[#168E6A]" />
          <p className="mt-3 text-base font-semibold text-[#292D32]">
            No high-confidence matches detected yet
          </p>
          <p className="mt-1 text-sm text-[#292D32]/70">
            As new lost and found reports arrive, matching categories, campus buildings, and dates
            will surface here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {matches.map((match) => (
            <HoloCard
              key={`${match.lostItem.id}_${match.foundItem.id}`}
              className="p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B4B6B7]/35 pb-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono-tabular font-semibold text-[#0F6B4F]">
                    {match.score}% Match Confidence
                  </span>
                  <span aria-hidden="true" className="text-[#B4B6B7]">
                    ·
                  </span>
                  <span className="text-[#292D32]/75">{match.reasons.join(' · ')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onClaimItem(match.foundItem)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#168E6A] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F6B4F] active:scale-[0.98]"
                >
                  Verify &amp; Claim Found Item
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Lost report side */}
                <div className="flex gap-3.5 rounded-lg border border-[#FBB03B]/55 bg-[#F8F9F7] p-3.5">
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-md bg-[#FFFFFF]">
                    <ItemImage
                      src={match.lostItem.imageUrl}
                      alt={match.lostItem.title}
                      category={match.lostItem.category}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#292D32]">
                      Lost Report · {match.lostItem.building}
                    </p>
                    <h3 className="mt-0.5 truncate text-sm font-semibold text-[#292D32]">
                      {match.lostItem.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-[#292D32]/75">
                      {match.lostItem.description}
                    </p>
                  </div>
                </div>

                {/* Found item side */}
                <div className="flex gap-3.5 rounded-lg border border-[#168E6A]/40 bg-[#F8F9F7] p-3.5">
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-md bg-[#FFFFFF]">
                    <ItemImage
                      src={match.foundItem.imageUrl}
                      alt={match.foundItem.title}
                      category={match.foundItem.category}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0F6B4F]">
                      Found in Custody · {match.foundItem.building}
                    </p>
                    <h3 className="mt-0.5 truncate text-sm font-semibold text-[#292D32]">
                      {match.foundItem.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-[#292D32]/75">
                      {match.foundItem.description}
                    </p>
                  </div>
                </div>
              </div>
            </HoloCard>
          ))}
        </div>
      )}
    </section>
  );
}
