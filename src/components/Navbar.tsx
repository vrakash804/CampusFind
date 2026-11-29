import { Bell, LogOut, Menu, ShieldCheck, UserCheck, X } from 'lucide-react';
import { useState } from 'react';
import { UserProfile } from '../types/campus';

export type ActiveTab = 'browse' | 'matches' | 'claims' | 'security';

interface NavbarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenReportModal: () => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  userProfile: UserProfile | null;
  notificationCount: number;
}

export function Navbar({
  activeTab,
  onSelectTab,
  onOpenReportModal,
  onOpenAuthModal,
  onSignOut,
  userProfile,
  notificationCount,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const isStaff = userProfile?.role === 'security' || userProfile?.role === 'admin';

  const navItems: { id: ActiveTab; label: string; badge?: number }[] = [
    { id: 'browse', label: 'Browse Items' },
    { id: 'matches', label: 'Smart Matches' },
    { id: 'claims', label: 'My Claims', badge: !isStaff && notificationCount > 0 ? notificationCount : undefined },
  ];

  if (isStaff) {
    navItems.push({
      id: 'security',
      label: 'Security Desk',
      badge: notificationCount > 0 ? notificationCount : undefined,
    });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#B4B6B7]/45 bg-[#FFFFFF]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('browse')}
          className="text-left text-lg font-bold tracking-tight text-[#292D32] transition-opacity hover:opacity-80 whitespace-nowrap shrink-0"
        >
          CampusFind
        </button>

        {/* Zone 2: Concise single-line navigation links with animated underlines */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`group relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#168E6A]' : 'text-[#292D32]/80 hover:text-[#292D32]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {item.label}
                  {item.badge !== undefined && (
                    <span
                      aria-label={`${item.badge} pending updates`}
                      className="inline-flex h-4 min-w-4 items-center justify-center rounded bg-[#FBB03B] px-1 text-[11px] font-semibold text-[#292D32] tabular-nums transition-transform duration-150 group-hover:scale-105"
                    >
                      {item.badge}
                    </span>
                  )}
                </span>
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 h-[2px] w-full origin-left bg-[#168E6A] transition-transform duration-200 ease-out ${
                    isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenReportModal}
            className="group relative py-1 text-sm font-medium text-[#292D32]/80 transition-colors hover:text-[#292D32] whitespace-nowrap shrink-0"
          >
            Report Item
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-0 bg-[#168E6A] transition-transform duration-200 ease-out group-hover:scale-x-100"
            />
          </button>
        </nav>

        {/* Zone 3: Primary Account / Sign In Action */}
        <div className="flex items-center gap-3 shrink-0">
          {userProfile ? (
            <div className="relative" data-no-spark="true">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                className="inline-flex items-center gap-2 rounded-lg border border-[#B4B6B7]/70 bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#292D32] transition-all duration-150 hover:border-[#292D32]/40 hover:bg-[#F8F9F7] active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                {userProfile.collegeVerified ? (
                  <UserCheck className="h-4 w-4 text-[#168E6A]" />
                ) : (
                  <Bell className="h-4 w-4 text-[#FBB03B]" />
                )}
                <span className="max-w-[130px] truncate">{userProfile.displayName}</span>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="cf-modal-enter absolute right-0 mt-2 w-64 rounded-xl border border-[#B4B6B7]/70 bg-[#FFFFFF] p-4 shadow-[0_12px_28px_-8px_rgba(41,45,50,0.16)]"
                >
                  <div className="border-b border-[#B4B6B7]/35 pb-3">
                    <p className="truncate text-sm font-semibold text-[#292D32]">
                      {userProfile.displayName}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#292D32]/70">
                      {userProfile.collegeEmail || userProfile.email}
                    </p>
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#0F6B4F]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span className="capitalize">{userProfile.role}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {userProfile.collegeVerified ? 'Campus Verified' : 'Verify .edu Email'}
                      </span>
                    </p>
                  </div>

                  <div className="mt-3 flex flex-col gap-1.5">
                    {!userProfile.collegeVerified && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenAuthModal();
                        }}
                        className="w-full rounded-lg bg-[#FBB03B]/20 px-3 py-2 text-left text-xs font-semibold text-[#292D32] transition-colors hover:bg-[#FBB03B]/35"
                      >
                        Verify Campus .edu Email
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignOut();
                      }}
                      className="inline-flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#292D32]/80 transition-colors hover:bg-[#F8F9F7] hover:text-[#292D32]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              data-no-spark="true"
              onClick={onOpenAuthModal}
              className="rounded-lg bg-[#168E6A] px-4 py-2 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#0F6B4F] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              Campus Sign In
            </button>
          )}

          <button
            type="button"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileNavOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#B4B6B7]/60 text-[#292D32] md:hidden"
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileNavOpen && (
        <div className="border-t border-[#B4B6B7]/40 bg-[#FFFFFF] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium ${
                  activeTab === item.id
                    ? 'bg-[#168E6A]/10 text-[#168E6A]'
                    : 'text-[#292D32] hover:bg-[#F8F9F7]'
                }`}
              >
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="rounded bg-[#FBB03B] px-1.5 py-0.5 text-xs font-semibold text-[#292D32] tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onOpenReportModal();
              }}
              className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#292D32] hover:bg-[#F8F9F7]"
            >
              Report Item
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
