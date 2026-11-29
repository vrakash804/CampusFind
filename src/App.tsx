import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CampusItem,
  ITEM_CATEGORIES,
  ItemCategory,
  ItemType,
  OwnershipClaim,
  UserProfile,
} from './types/campus';
import { auth, googleProvider } from './lib/firebase';
import {
  ensureUserProfile,
  seedStarterCatalogIfEmpty,
  subscribeAllClaimsForSecurity,
  subscribeCampusItems,
  subscribeUserClaims,
} from './lib/firestoreService';
import { computeSmartMatches } from './lib/matching';
import { STARTER_PUBLIC_ITEMS } from './lib/seedData';
import { ClickSpark } from './components/ClickSpark';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HoloCard } from './components/HoloCard';
import { ItemImage } from './components/ItemImage';
import { ActiveTab, Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { ReportItemModal } from './components/ReportItemModal';
import { ClaimModal } from './components/ClaimModal';
import { ClaimsView } from './components/ClaimsView';
import { SmartMatchesView } from './components/SmartMatchesView';
import { SecurityDashboard } from './components/SecurityDashboard';

type TypeFilter = 'all' | ItemType;

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('browse');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [liveItems, setLiveItems] = useState<CampusItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [userClaims, setUserClaims] = useState<OwnershipClaim[]>([]);
  const [staffPendingCount, setStaffPendingCount] = useState(0);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<ItemCategory | 'All'>('All');

  // Modals & notifications
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<CampusItem | null>(null);
  const [claimItem, setClaimItem] = useState<CampusItem | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const notify = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 5000);
  };

  // Subscribe to Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const profile = await ensureUserProfile(fbUser);
          setUserProfile(profile);
          if (profile.role === 'admin') {
            void seedStarterCatalogIfEmpty(profile);
          }
        } catch (err) {
          notify('error', err instanceof Error ? err.message : 'Unable to load account profile.');
        }
      } else {
        setUserProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Subscribe to public campus catalog
  useEffect(() => {
    const unsub = subscribeCampusItems(
      (items) => {
        setLiveItems(items);
        setItemsLoading(false);
      },
      () => {
        setItemsLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Subscribe to user claims or staff queue count
  useEffect(() => {
    if (!authReady || !userProfile) {
      setUserClaims([]);
      setStaffPendingCount(0);
      return;
    }

    const unsubClaims = subscribeUserClaims(userProfile.uid, (claims) => {
      setUserClaims(claims);
    });

    let unsubStaff: (() => void) | undefined;
    if (userProfile.role === 'security' || userProfile.role === 'admin') {
      unsubStaff = subscribeAllClaimsForSecurity((allClaims) => {
        const pending = allClaims.filter(
          (c) => c.status === 'pending' || c.status === 'flagged' || c.status === 'approved'
        ).length;
        setStaffPendingCount(pending);
      });
    }

    return () => {
      unsubClaims();
      if (unsubStaff) unsubStaff();
    };
  }, [authReady, userProfile]);

  const catalogItems = liveItems.length > 0 ? liveItems : STARTER_PUBLIC_ITEMS;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogItems.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.building.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [catalogItems, typeFilter, categoryFilter, searchQuery]);

  const smartMatches = useMemo(() => computeSmartMatches(catalogItems), [catalogItems]);

  const userNotificationCount =
    userProfile?.role === 'security' || userProfile?.role === 'admin'
      ? staffPendingCount
      : userClaims.filter((c) => c.status === 'approved').length;

  const handleGoogleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
    notify('success', 'Signed in with verified Google account.');
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab('browse');
    notify('success', 'Signed out securely.');
  };

  const handleOpenClaim = (item: CampusItem) => {
    if (!userProfile) {
      setAuthModalOpen(true);
      return;
    }
    if (liveItems.length === 0) {
      notify('error', 'Preview catalog item — sign in as Admin or report a live item to persist claims.');
      return;
    }
    setDetailItem(null);
    setClaimItem(item);
  };

  const handleOpenReport = () => {
    if (!userProfile) {
      setAuthModalOpen(true);
      return;
    }
    setReportModalOpen(true);
  };

  const activeCount = catalogItems.filter((i) => i.status !== 'collected' && i.status !== 'closed').length;
  const collectedCount = catalogItems.filter((i) => i.status === 'collected').length;

  return (
    <ErrorBoundary>
      <ClickSpark>
        <div className="flex min-h-screen flex-col bg-[#F8F9F7] text-[#292D32]">
          <Navbar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenReportModal={handleOpenReport}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onSignOut={handleSignOut}
            userProfile={userProfile}
            notificationCount={userNotificationCount}
          />

          {/* Live feedback toast */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-5 right-5 z-50 cf-modal-enter max-w-sm rounded-xl border border-[#B4B6B7]/70 bg-[#FFFFFF] px-4 py-3 shadow-[0_14px_30px_-8px_rgba(41,45,50,0.2)]"
            >
              <div className="flex items-start gap-2.5">
                {toast.type === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#168E6A]" />
                ) : (
                  <Lock className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#FBB03B]" />
                )}
                <p className="text-xs font-medium text-[#292D32]">{toast.message}</p>
                <button
                  type="button"
                  onClick={() => setToast(null)}
                  aria-label="Dismiss notification"
                  className="ml-1 text-[#292D32]/50 hover:text-[#292D32]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
            {activeTab === 'browse' && (
              <div className="space-y-10">
                {/* Editorial Campus Hero */}
                <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
                  <div className="flex flex-col justify-between rounded-xl border border-[#B4B6B7]/55 bg-[#FFFFFF] p-7 sm:p-9 lg:col-span-6">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#0F6B4F]">
                        Student Union &amp; Campus Security Registry
                      </p>
                      <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#292D32] sm:text-4xl [text-wrap:balance]">
                        Verified recovery for lost campus property.
                      </h1>
                      <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#292D32]/75">
                        Report lost or found belongings with institutional verification, keep
                        distinguishing ownership details strictly private, and collect confirmed
                        items using a single-use OTP at the Security Desk.
                      </p>
                    </div>

                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handleOpenReport}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#168E6A] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#0F6B4F] active:scale-[0.98]"
                      >
                        <Plus className="h-4 w-4" />
                        Report Lost or Found Item
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('matches')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#B4B6B7] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#292D32] transition-colors hover:bg-[#F8F9F7]"
                      >
                        View Smart Matches ({smartMatches.length})
                      </button>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-[#B4B6B7]/55 bg-[#FFFFFF] lg:col-span-6">
                    <img
                      src="/src/assets/images/campus_hero_desk_1795768000960.jpg"
                      alt="University Student Union atrium and lost-and-found information desk"
                      referrerPolicy="no-referrer"
                      className="h-64 w-full object-cover sm:h-80 lg:h-full"
                    />
                  </div>
                </section>

                {/* Full-width 4-column Campus Metrics Strip */}
                <section
                  aria-label="Campus recovery overview"
                  className="grid grid-cols-2 gap-4 rounded-xl border border-[#B4B6B7]/55 bg-[#FFFFFF] p-5 sm:grid-cols-4 sm:divide-x sm:divide-[#B4B6B7]/40"
                >
                  <div className="sm:px-4 first:sm:pl-1">
                    <p className="text-xs font-medium text-[#292D32]/65">Active Registry Items</p>
                    <p className="mt-1 font-mono-tabular text-2xl font-semibold text-[#292D32]">
                      {activeCount}
                    </p>
                  </div>
                  <div className="sm:px-4">
                    <p className="text-xs font-medium text-[#292D32]/65">Smart Match Leads</p>
                    <p className="mt-1 font-mono-tabular text-2xl font-semibold text-[#0F6B4F]">
                      {smartMatches.length}
                    </p>
                  </div>
                  <div className="sm:px-4">
                    <p className="text-xs font-medium text-[#292D32]/65">OTP Handovers Completed</p>
                    <p className="mt-1 font-mono-tabular text-2xl font-semibold text-[#292D32]">
                      {collectedCount}
                    </p>
                  </div>
                  <div className="sm:px-4">
                    <p className="text-xs font-medium text-[#292D32]/65">Claim Limit Guard</p>
                    <p className="mt-1 font-mono-tabular text-2xl font-semibold text-[#292D32]">
                      3 Max
                    </p>
                  </div>
                </section>

                {/* Search & Interactive Category Filters */}
                <section className="space-y-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    {/* Animated search focus bar */}
                    <div
                      className={`relative flex-1 max-w-lg rounded-lg border bg-[#FFFFFF] transition-all duration-150 ${
                        searchFocused
                          ? 'border-[#168E6A] shadow-[0_0_0_3px_rgba(22,142,106,0.12)]'
                          : 'border-[#B4B6B7]/80'
                      }`}
                    >
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#292D32]/50" />
                      <input
                        type="search"
                        value={searchQuery}
                        onFocus={() => setSearchFocused(true)}
                        onBlur={() => setSearchFocused(false)}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by item, building, or room..."
                        aria-label="Search campus lost and found items"
                        className="w-full rounded-lg bg-transparent py-2.5 pl-10 pr-4 text-sm text-[#292D32] placeholder:text-[#292D32]/45 focus:outline-none"
                      />
                    </div>

                    {/* Lost / Found segmented toggle */}
                    <div
                      role="group"
                      aria-label="Filter by lost or found status"
                      className="inline-flex rounded-lg border border-[#B4B6B7]/60 bg-[#FFFFFF] p-1"
                    >
                      {(
                        [
                          { id: 'all', label: 'All Items' },
                          { id: 'found', label: 'Found in Custody' },
                          { id: 'lost', label: 'Lost Reports' },
                        ] as { id: TypeFilter; label: string }[]
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setTypeFilter(tab.id)}
                          className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            typeFilter === tab.id
                              ? tab.id === 'lost'
                                ? 'bg-[#FBB03B] text-[#292D32]'
                                : 'bg-[#168E6A] text-white'
                              : 'text-[#292D32]/75 hover:bg-[#F8F9F7]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Interactive Category Filter Bar */}
                  <div className="flex flex-wrap items-center gap-2">
                    {(['All', ...ITEM_CATEGORIES] as const).map((category) => {
                      const active = categoryFilter === category;
                      return (
                        <button
                          key={category}
                          type="button"
                          onClick={() => setCategoryFilter(category)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 ${
                            active
                              ? 'border-[#292D32] bg-[#292D32] text-white'
                              : 'border-[#B4B6B7]/65 bg-[#FFFFFF] text-[#292D32]/80 hover:border-[#292D32]/50 hover:text-[#292D32]'
                          }`}
                        >
                          {category}
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Holographic Item Grid */}
                <section aria-label="Lost and found item listings">
                  {itemsLoading ? (
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <div
                          key={n}
                          className="h-[370px] animate-pulse rounded-xl border border-[#B4B6B7]/40 bg-[#FFFFFF] p-4"
                        >
                          <div className="h-44 rounded-lg bg-[#F8F9F7]" />
                          <div className="mt-4 h-4 w-2/3 rounded bg-[#F8F9F7]" />
                          <div className="mt-2.5 h-3 w-full rounded bg-[#F8F9F7]" />
                          <div className="mt-2 h-3 w-4/5 rounded bg-[#F8F9F7]" />
                        </div>
                      ))}
                    </div>
                  ) : filteredItems.length === 0 ? (
                    <div className="rounded-xl border border-[#B4B6B7]/55 bg-[#FFFFFF] p-12 text-center">
                      <p className="text-base font-semibold text-[#292D32]">
                        No items match your current filters
                      </p>
                      <p className="mt-1 text-sm text-[#292D32]/70">
                        Try clearing your search query or switching category filters.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setTypeFilter('all');
                          setCategoryFilter('All');
                        }}
                        className="mt-5 rounded-lg border border-[#B4B6B7] px-4 py-2 text-xs font-semibold text-[#292D32] hover:bg-[#F8F9F7]"
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {filteredItems.map((item, idx) => {
                        const isLost = item.type === 'lost';
                        return (
                          <HoloCard
                            key={item.id}
                            onClick={() => setDetailItem(item)}
                            ariaLabel={`Inspect ${item.title}`}
                            className="cf-reveal"
                          >
                            <div
                              style={{ animationDelay: `${Math.min(idx * 35, 210)}ms` }}
                              className="flex h-full flex-col"
                            >
                              <div className="relative h-48 overflow-hidden border-b border-[#B4B6B7]/35 bg-[#F8F9F7]">
                                <ItemImage
                                  src={item.imageUrl}
                                  alt={item.title}
                                  category={item.category}
                                />
                                {/* Clean semantic state bar (never hue-only) */}
                                <div
                                  className={`absolute left-3 top-3 rounded-md px-2.5 py-1 text-[11px] font-semibold tracking-wide ${
                                    isLost
                                      ? 'bg-[#FBB03B] text-[#292D32]'
                                      : 'bg-[#168E6A] text-white'
                                  }`}
                                >
                                  {isLost ? 'Lost Report' : 'Found Item'}
                                </div>
                              </div>

                              <div className="flex flex-1 flex-col justify-between p-5">
                                <div>
                                  {/* Unboxed metadata with typographic separators */}
                                  <p className="text-xs font-medium text-[#292D32]/65">
                                    <span>{item.category}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span className="tabular-nums">{item.dateOccurred}</span>
                                  </p>
                                  <h3 className="mt-1.5 text-base font-semibold leading-snug text-[#292D32]">
                                    {item.title}
                                  </h3>
                                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#292D32]/75">
                                    {item.description}
                                  </p>
                                </div>

                                <div className="mt-4 flex items-center justify-between border-t border-[#B4B6B7]/30 pt-3.5 text-xs">
                                  <span className="inline-flex items-center gap-1.5 truncate text-[#292D32]/75">
                                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#168E6A]" />
                                    <span className="truncate">{item.building}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 font-semibold text-[#168E6A] shrink-0">
                                    {item.status === 'collected' ? 'Collected' : 'Verify'}
                                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                                  </span>
                                </div>
                              </div>
                            </div>
                          </HoloCard>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {activeTab === 'matches' && (
              <SmartMatchesView
                matches={smartMatches}
                onClaimItem={handleOpenClaim}
                onBrowseAll={() => setActiveTab('browse')}
              />
            )}

            {activeTab === 'claims' && (
              <ClaimsView
                userProfile={userProfile}
                claims={userClaims}
                onRequireAuth={() => setAuthModalOpen(true)}
                onBrowseItems={() => setActiveTab('browse')}
              />
            )}

            {activeTab === 'security' &&
              (userProfile?.role === 'security' || userProfile?.role === 'admin') && (
                <SecurityDashboard userProfile={userProfile} onNotify={notify} />
              )}
          </main>

          {/* Clean Dark Charcoal Footer */}
          <footer className="border-t border-[#B4B6B7]/40 bg-[#292D32] text-[#F8F9F7]">
            <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
              <div>
                <p className="text-sm font-bold tracking-tight">CampusFind</p>
                <p className="mt-1 text-xs text-[#B4B6B7]">
                  Student Union Security Desk · Private ownership verification &amp; OTP-secured recovery.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-6 text-xs text-[#B4B6B7]">
                <button
                  type="button"
                  onClick={() => setActiveTab('browse')}
                  className="hover:text-white transition-colors"
                >
                  Browse Registry
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('matches')}
                  className="hover:text-white transition-colors"
                >
                  Smart Matching
                </button>
                <button
                  type="button"
                  onClick={handleOpenReport}
                  className="hover:text-white transition-colors"
                >
                  Report Item
                </button>
                <span className="inline-flex items-center gap-1.5 text-[#F8F9F7]/85">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#168E6A]" />
                  Zero public PII exposure
                </span>
              </div>
            </div>
          </footer>

          {/* Public Item Detail Drawer/Modal (strictly no private ownership secrets) */}
          {detailItem && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="detail-item-title"
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#292D32]/50 p-4 backdrop-blur-[2px]"
            >
              <div className="cf-modal-enter w-full max-w-lg overflow-hidden rounded-xl border border-[#B4B6B7]/70 bg-[#FFFFFF] shadow-[0_20px_45px_-12px_rgba(41,45,50,0.22)]">
                <div className="relative h-56 border-b border-[#B4B6B7]/35 bg-[#F8F9F7]">
                  <ItemImage
                    src={detailItem.imageUrl}
                    alt={detailItem.title}
                    category={detailItem.category}
                  />
                  <button
                    type="button"
                    onClick={() => setDetailItem(null)}
                    aria-label="Close item details"
                    className="absolute right-3 top-3 rounded-lg bg-[#FFFFFF]/90 p-1.5 text-[#292D32] hover:bg-[#FFFFFF]"
                  >
                    <X className="h-4.5 w-4.5" />
                  </button>
                </div>

                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#292D32]/70">
                    <span>
                      {detailItem.type === 'lost' ? 'Lost Report' : 'Found Item'} · {detailItem.category}
                    </span>
                    <span className="tabular-nums">{detailItem.dateOccurred}</span>
                  </div>

                  <div>
                    <h2 id="detail-item-title" className="text-lg font-semibold text-[#292D32]">
                      {detailItem.title}
                    </h2>
                    <p className="mt-1 text-xs font-medium text-[#0F6B4F]">
                      {detailItem.building} · {detailItem.location}
                    </p>
                  </div>

                  <p className="text-sm leading-relaxed text-[#292D32]/80">
                    {detailItem.description}
                  </p>

                  <div className="rounded-lg border border-[#B4B6B7]/45 bg-[#F8F9F7] p-3.5 text-xs text-[#292D32]/75">
                    <div className="flex items-center gap-1.5 font-semibold text-[#292D32]">
                      <Lock className="h-3.5 w-3.5 text-[#168E6A]" />
                      <span>Private Ownership Verification Required</span>
                    </div>
                    <p className="mt-1">
                      Distinguishing serials and hidden details are isolated from public view.
                      Submit your ownership proof to request an OTP pickup pass.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-3 border-t border-[#B4B6B7]/35 pt-4">
                    <button
                      type="button"
                      onClick={() => setDetailItem(null)}
                      className="rounded-lg border border-[#B4B6B7] px-4 py-2 text-xs font-semibold text-[#292D32] hover:bg-[#F8F9F7]"
                    >
                      Close
                    </button>
                    {detailItem.status !== 'collected' && detailItem.status !== 'closed' && (
                      <button
                        type="button"
                        data-no-spark="true"
                        onClick={() => handleOpenClaim(detailItem)}
                        className="rounded-lg bg-[#168E6A] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0F6B4F]"
                      >
                        {detailItem.type === 'found' ? 'Claim This Item' : 'Report Match / Lead'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          <AuthModal
            isOpen={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            onGoogleSignIn={handleGoogleSignIn}
            userProfile={userProfile}
            onProfileUpdated={setUserProfile}
            onNotify={notify}
          />

          <ReportItemModal
            isOpen={reportModalOpen}
            onClose={() => setReportModalOpen(false)}
            userProfile={userProfile}
            onRequireAuth={() => {
              setReportModalOpen(false);
              setAuthModalOpen(true);
            }}
            onNotify={notify}
          />

          <ClaimModal
            item={claimItem}
            onClose={() => setClaimItem(null)}
            userProfile={userProfile}
            existingClaims={userClaims}
            onRequireAuth={() => {
              setClaimItem(null);
              setAuthModalOpen(true);
            }}
            onNotify={notify}
          />
        </div>
      </ClickSpark>
    </ErrorBoundary>
  );
}
