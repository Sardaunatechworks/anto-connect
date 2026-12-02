import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  ClipboardCheck,
  Network,
  CreditCard,
  QrCode,
  MapPin,
  FileBarChart2,
  ShieldAlert,
  Menu,
  X,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
  { to: '/members', label: 'Members', icon: Users, permission: 'members.view' },
  { to: '/reviews', label: 'Review Queue', icon: ClipboardCheck, permission: 'reviews.view' },
  {
    to: '/committees',
    label: 'Committees & Appointments',
    icon: Network,
    permission: 'appointments.view',
  },
  { to: '/cards', label: 'ID Cards (CR80)', icon: CreditCard, permission: 'cards.view' },
  { to: '/verify-lookup', label: 'QR Verification', icon: QrCode },
  { to: '/locations', label: 'Locations Master', icon: MapPin, permission: 'locations.view' },
  {
    to: '/operations',
    label: 'Activities & Reports',
    icon: FileBarChart2,
    permission: 'reports.view',
  },
  {
    to: '/governance',
    label: 'Admin, Audit & Privacy',
    icon: ShieldAlert,
    permission: 'governance.view',
  },
];

export const AppShell: React.FC = () => {
  const { user, logout, hasPermission } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const primaryGrant = user?.grants?.[0];
  const hasBreakGlass = user?.grants?.some((g) => g.is_break_glass);

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(item.permission)
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* WCAG 2.2 AA Skip Navigation Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-[#0f4c81] focus:px-4 focus:py-2 focus:text-white focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Mobile Top Header (360px optimized) */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-[#092c4c] px-4 py-3 text-white shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/assets/anto-logo.jpg"
            alt="ANTO Grassroots Network Logo"
            className="h-9 w-9 shrink-0 rounded-full bg-white object-contain p-0.5 ring-2 ring-[#ea6a0a]"
          />
          <div className="truncate">
            <div className="text-sm font-bold leading-tight truncate">ANTO Connect</div>
            <div className="text-[11px] text-sky-200 truncate">
              {primaryGrant ? `${primaryGrant.role_name}` : 'AGCN Portal'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Sidebar (Desktop persistent + Mobile drawer) */}
      <aside
        className={`${
          mobileOpen ? 'fixed inset-0 top-[60px] z-40 block' : 'hidden'
        } lg:static lg:block lg:w-72 lg:shrink-0 bg-[#092c4c] text-slate-100 flex flex-col justify-between`}
      >
        <div className="flex flex-col h-full justify-between overflow-y-auto">
          <div>
            {/* Brand Header on Desktop */}
            <div className="hidden lg:flex items-center gap-3 px-5 py-4 border-b border-white/10">
              <img
                src="/assets/anto-logo.jpg"
                alt="ANTO Grassroots Network Logo"
                className="h-11 w-11 shrink-0 rounded-full bg-white object-contain p-0.5 ring-2 ring-[#ea6a0a]"
              />
              <div>
                <h1 className="text-base font-bold tracking-tight text-white">ANTO Connect</h1>
                <p className="text-xs text-sky-200">AGCN Membership &amp; Admin</p>
              </div>
            </div>

            {/* Active Organizational Scope Pill */}
            <div className="mx-3 mt-4 rounded-xl bg-[#0c3b66] p-3 border border-sky-400/20">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Authorized Scope
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                {primaryGrant?.role_name ?? 'Scoped User'}
              </div>
              <div className="mt-0.5 text-xs text-sky-200 font-code">
                {primaryGrant?.scope_unit_code
                  ? `${primaryGrant.scope_unit_code} — ${primaryGrant.scope_unit_name}`
                  : primaryGrant?.scope_type === 'central'
                    ? 'All AGCN (Dutse & Kiyawa)'
                    : 'Verification Only'}
              </div>
            </div>

            {/* Navigation */}
            <nav aria-label="Main Navigation" className="mt-4 space-y-1 px-3">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#d95d00] text-white shadow-xs'
                          : 'text-slate-200 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* User Account Footer */}
          <div className="p-3 border-t border-white/10 mt-6">
            <div className="px-2 py-1.5">
              <div className="text-sm font-semibold text-white truncate">{user?.name}</div>
              <div className="text-xs text-sky-200 truncate">{user?.email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 transition-colors"
            >
              <LogOut className="h-4 w-4" />
              Sign Out Securely
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {hasBreakGlass && (
          <div
            role="alert"
            className="bg-red-800 px-4 py-2.5 text-xs font-semibold text-white flex items-center justify-between"
          >
            <span>
              EMERGENCY BREAK-GLASS SESSION ACTIVE — Every read, search, and action is logged to
              the immutable security audit ledger.
            </span>
          </div>
        )}

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-600">
          ANTO Grassroots Coordination Network (AGCN) • Dutse &amp; Kiyawa LGAs, Jigawa State •{' '}
          <span className="font-semibold text-slate-800">
            Powered by Coding Technology of Coding Group PLC
          </span>
        </footer>
      </div>
    </div>
  );
};
