import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  ClipboardCheck,
  Network,
  MapPin,
  CreditCard,
  QrCode,
  FileBarChart2,
  ShieldCheck,
  Settings,
  Menu,
  X,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

interface NavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
  { to: '/members', label: 'Members', icon: Users, permission: 'members.view' },
  { to: '/reviews', label: 'Review Queue', shortLabel: 'Reviews', icon: ClipboardCheck, permission: 'reviews.view' },
  { to: '/committees', label: 'Committees', icon: Network, permission: 'appointments.view' },
  { to: '/locations', label: 'Locations', icon: MapPin, permission: 'locations.view' },
  { to: '/cards', label: 'ID Cards', icon: CreditCard, permission: 'cards.view' },
  { to: '/verify-lookup', label: 'QR Verification', shortLabel: 'Verify', icon: QrCode },
  { to: '/operations', label: 'Activities & Reports', shortLabel: 'Reports', icon: FileBarChart2, permission: 'reports.view' },
  { to: '/administration', label: 'Administration', shortLabel: 'Admin', icon: ShieldCheck, permission: 'governance.view' },
  { to: '/settings', label: 'Settings', icon: Settings, permission: 'governance.settings' },
];

export const AppShell: React.FC = () => {
  const { user, logout, hasPermission } = useAuthStore();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  const primaryGrant = user?.grants?.[0];
  const hasBreakGlass = user?.grants?.some((g) => g.is_break_glass);

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(item.permission)
  );

  const mobileBottomNav = visibleNav.slice(0, 4);

  const assignedAreaLabel = primaryGrant?.scope_unit_code
    ? `${primaryGrant.scope_unit_name} (${primaryGrant.scope_unit_code})`
    : primaryGrant?.scope_type === 'central'
      ? 'All AGCN Areas'
      : 'Verification Only';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F9FC] text-[#172B3A]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[#1769AA] focus:px-4 focus:py-2 focus:text-white focus:font-medium"
      >
        Skip to main content
      </a>

      {/* Mobile & Tablet Top Bar (< 1024px) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 flex items-center justify-between bg-white border-b border-slate-200 px-3 sm:px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/assets/anto-logo.jpg"
            alt="ANTO Connect Logo"
            className="h-9 w-9 shrink-0 rounded-full object-contain border border-slate-200 bg-white"
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#172B3A] truncate">ANTO Connect</div>
            <div className="text-[11px] text-[#667085] truncate">
              {primaryGrant?.role_name ?? 'Member Portal'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen((v) => !v)}
          aria-expanded={mobileDrawerOpen}
          aria-label={mobileDrawerOpen ? 'Close menu' : 'Open menu'}
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#172B3A] hover:bg-slate-100"
        >
          {mobileDrawerOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 top-14 z-30 bg-[#172B3A]/40"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar (Desktop collapsible + Mobile slide-over drawer) */}
      <aside
        className={`${
          mobileDrawerOpen ? 'fixed inset-y-0 left-0 top-14 z-40 w-72 flex' : 'hidden'
        } lg:sticky lg:top-0 lg:h-screen lg:flex flex-col justify-between bg-white border-r border-slate-200 transition-all duration-150 ${
          collapsed ? 'lg:w-20' : 'lg:w-64'
        } shrink-0`}
      >
        <div className="flex flex-col flex-1 min-h-0 overflow-y-auto">
          {/* Desktop Brand Header */}
          <div className="hidden lg:flex items-center justify-between gap-2 px-4 h-16 border-b border-slate-200 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/anto-logo.jpg"
                alt="ANTO Connect Logo"
                className="h-9 w-9 shrink-0 rounded-full object-contain border border-slate-200 bg-white"
              />
              {!collapsed && (
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#172B3A] truncate">ANTO Connect</div>
                  <div className="text-[11px] text-[#667085] truncate">AGCN Portal</div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#667085] hover:bg-slate-100 hover:text-[#172B3A]"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Assigned Area Summary */}
          {!collapsed && (
            <div className="mx-3 mt-3 rounded-lg bg-[#F7F9FC] px-3 py-2.5 border border-slate-200/80">
              <div className="text-[11px] font-medium text-[#667085]">Assigned Area</div>
              <div className="mt-0.5 text-xs font-semibold text-[#172B3A] truncate">
                {primaryGrant?.role_name ?? 'User'}
              </div>
              <div className="text-[11px] text-[#1769AA] truncate">{assignedAreaLabel}</div>
            </div>
          )}

          {/* Navigation Links */}
          <nav aria-label="Main Navigation" className="mt-3 space-y-1 px-2.5 pb-4">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  onClick={() => setMobileDrawerOpen(false)}
                  className={({ isActive }) =>
                    `relative flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      collapsed ? 'lg:justify-center lg:px-2' : ''
                    } ${
                      isActive
                        ? 'bg-[#FFF4E8] text-[#172B3A] font-semibold before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-1 before:rounded-r before:bg-[#F28C28]'
                        : 'text-[#667085] hover:bg-slate-100 hover:text-[#172B3A]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Footer */}
        <div className="p-3 border-t border-slate-200 shrink-0 bg-white">
          {!collapsed && (
            <div className="px-2 pb-2 min-w-0">
              <div className="text-xs font-semibold text-[#172B3A] truncate">{user?.name}</div>
              <div className="text-[11px] text-[#667085] truncate">{user?.email}</div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Sign Out' : undefined}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#172B3A] hover:bg-red-50 hover:text-[#C62828] hover:border-red-200 transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Container */}
      <div className="flex-1 min-w-0 flex flex-col">
        {hasBreakGlass && (
          <div
            role="alert"
            className="bg-[#C62828] px-4 py-2 text-xs font-medium text-white text-center"
          >
            Temporary emergency access is active. All actions are recorded in Activity History.
          </div>
        )}

        <main
          id="main-content"
          className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 md:pb-8"
        >
          <Outlet />
        </main>

        <footer className="hidden md:block border-t border-slate-200 bg-white px-6 py-3 text-center text-xs text-[#667085]">
          ANTO Grassroots Coordination Network &bull; Powered by Coding Technology of Coding Group PLC
        </footer>
      </div>

      {/* Mobile Bottom Navigation (< 768px) */}
      <nav
        aria-label="Quick Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-slate-200 grid grid-cols-5 h-16 px-1"
      >
        {mobileBottomNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 ${
                  isActive ? 'text-[#1769AA] font-semibold' : 'text-[#667085]'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-full">{item.shortLabel ?? item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#667085] px-1"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
};
