import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Boxes,
  CalendarClock,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Settings,
  User,
  X,
  CheckCircle2,
  Info,
  AlertTriangle,
} from 'lucide-react';
import { useMedSupply } from '../context/MedSupplyContext';

export type NavPage =
  | 'overview'
  | 'inventory'
  | 'forecasts'
  | 'transfers'
  | 'procurement'
  | 'reports';

interface LayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activePage,
  onNavigate,
  onOpenSettings,
  onOpenProfile,
  children,
}) => {
  const { state, proposals, procurementSuggestions, toast, dismissToast } = useMedSupply();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const navItems: Array<{
    id: NavPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'forecasts', label: 'Forecasts', icon: CalendarClock },
    {
      id: 'transfers',
      label: 'Transfers',
      icon: ArrowLeftRight,
      badge: proposals.length > 0 ? proposals.length : undefined,
    },
    {
      id: 'procurement',
      label: 'Procurement',
      icon: ClipboardList,
      badge: procurementSuggestions.length > 0 ? procurementSuggestions.length : undefined,
    },
    { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
  ];

  const handleSelect = (page: NavPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#E6F0E9] px-3.5 py-5 border-r border-[#D6E4DA]">
      <div>
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-2.5 pb-6">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#477B61] text-white shadow-xs">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
              <path
                d="M12 4C12 4 6.5 8.2 6.5 13.5C6.5 16.8 8.9 19.5 12 19.5C15.1 19.5 17.5 16.8 17.5 13.5C17.5 8.2 12 4 12 4Z"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <path
                d="M12 10V16M9 13H15"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-base font-semibold tracking-tight text-[#24543F]">MedSupply</p>
            <p className="truncate text-[11px] text-[#4A5C52]">Medicine Supply Network</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="space-y-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelect(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#24543F] text-white shadow-xs'
                    : 'text-[#293B32] hover:bg-[#DCECEB]/80 hover:text-[#24543F]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    aria-hidden="true"
                    className={`h-4 w-4 ${isActive ? 'text-white' : 'text-[#477B61]'}`}
                  />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    aria-label={`${item.badge} pending`}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#FFFFFF] text-[#24543F] border border-[#D2E2D6]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer: Settings & Profile separately */}
      <div className="space-y-2 border-t border-[#D2E2D6] pt-4">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            setMobileOpen(false);
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#293B32] hover:bg-[#DCECEB]/80 hover:text-[#24543F] transition-colors"
        >
          <Settings className="h-4 w-4 text-[#477B61]" aria-hidden="true" />
          Settings
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenProfile();
            setMobileOpen(false);
          }}
          aria-label={`Open profile for ${state.profile.name}`}
          className="flex w-full items-center gap-2.5 rounded-lg bg-white/85 px-3 py-2.5 text-left border border-[#D4E2D8] hover:bg-white transition-colors"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#DCECEB] text-[#24543F]">
            <User className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#293B32]">
              {state.profile.name}
            </p>
            <p className="truncate text-[11px] text-[#4A5C52]">{state.profile.role}</p>
          </div>
        </button>

        <p className="px-2 pt-1 text-[11px] leading-snug text-[#4A5C52]">
          Smarter medicine distribution. Healthier communities.
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7FAF7] text-[#293B32] flex">
      {/* Desktop compact left sidebar */}
      <aside className="hidden lg:block lg:w-60 lg:shrink-0" aria-label="Primary sidebar">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-[#24543F]/25"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E3EAE4] bg-[#E6F0E9] px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="rounded-lg p-1.5 text-[#24543F] hover:bg-[#DCECEB]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="text-base font-semibold text-[#24543F]">MedSupply</span>
          </div>
          <button
            type="button"
            onClick={onOpenProfile}
            className="flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-[#293B32] border border-[#D4E2D8]"
          >
            <User className="h-3.5 w-3.5 text-[#477B61]" aria-hidden="true" />
            Profile
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>

      {/* Gentle accessible toast notification */}
      {toast && (
        <div
          className="fixed bottom-5 right-5 z-50 max-w-sm"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start gap-3 rounded-xl border border-[#D2E2D6] bg-white px-4 py-3 shadow-md">
            {toast.tone === 'success' && (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-[#477B61]"
                aria-hidden="true"
              />
            )}
            {toast.tone === 'info' && (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#477B61]" aria-hidden="true" />
            )}
            {toast.tone === 'warning' && (
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#C48B2E]"
                aria-hidden="true"
              />
            )}
            <p className="text-sm text-[#293B32]">{toast.message}</p>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss message"
              className="text-[#53655B] hover:text-[#293B32]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
