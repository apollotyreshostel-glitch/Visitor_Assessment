import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FileSpreadsheet,
  ClipboardCheck,
  QrCode,
  ShieldCheck,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../common/BrandLogo';

export const SIDEBAR_ITEMS = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
    permissions: ['view_dashboard']
  },
  {
    key: 'reports',
    label: 'Reports',
    to: '/reports',
    icon: FileSpreadsheet,
    permissions: ['view_reports']
  },
  {
    key: 'assessment_panel',
    label: 'Assessment Panel',
    to: '/assessment-panel',
    icon: ClipboardCheck,
    permissions: ['view_assessment_panel']
  },
  {
    key: 'qr_questions',
    label: 'Assessment QR & Questions',
    to: '/qr-questions',
    icon: QrCode,
    permissions: ['manage_qr_code', 'add_questions', 'edit_questions', 'delete_questions']
  },
  {
    key: 'checking',
    label: 'Checking',
    to: '/checking',
    icon: ShieldCheck,
    permissions: ['access_checking']
  },
  {
    key: 'admin_panel',
    label: 'Admin Panel',
    to: '/admin-panel',
    icon: Settings,
    permissions: ['manage_application_settings', 'manage_users', 'manage_permissions']
  }
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile
}) {
  const { hasAnyPermission, logout, user } = useAuth();

  const visibleItems = SIDEBAR_ITEMS.filter((item) =>
    hasAnyPermission(item.permissions)
  );

  const navContent = (
    <div
      className="flex flex-col h-full select-none shadow-[2px_0_14px_rgba(20,10,35,0.08)]"
      style={{
        backgroundColor: 'var(--color-sidebar-bg, #3B0F63)',
        color: 'var(--color-sidebar-text, #EDE6FA)'
      }}
    >
      {/* Top Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
        <BrandLogo compact={collapsed} lightText />
        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-[#C9B9E8] hover:text-white hover:bg-white/10 transition"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden h-8 w-8 flex items-center justify-center rounded-lg text-[#C9B9E8] hover:text-white hover:bg-white/10 transition"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links (Hostel Management active white pill style) */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.key}
              to={item.to}
              onClick={onCloseMobile}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-[13.5px] font-semibold transition-all ${
                  isActive
                    ? 'bg-white text-[var(--purple-900)] shadow-sm'
                    : 'text-[#D9CBEF] hover:text-white hover:bg-white/[0.07]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className="h-[18px] w-[18px] shrink-0 transition-colors"
                    style={
                      isActive
                        ? { color: 'var(--purple-600, #7C3AED)' }
                        : undefined
                    }
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom User Summary & Logout */}
      <div className="p-3 border-t border-white/12">
        {!collapsed && user && (
          <div className="flex items-center gap-2.5 px-2 py-2 mb-2">
            <div
              className="h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
              style={{ backgroundColor: 'var(--purple-600, #7C3AED)' }}
            >
              {user.name?.charAt(0)?.toUpperCase() || 'A'}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold tracking-wider uppercase text-[#B79EE0] truncate">
                {user.role?.name || (user.roleType === 'super_admin' ? 'SUPER ADMIN' : 'USER')}
              </p>
              <p className="text-[13px] font-semibold text-white truncate">{user.name}</p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center lg:justify-start gap-3 px-3 py-2.5 rounded-[10px] text-[13.5px] font-semibold text-[#C9B9E8] hover:bg-white/[0.08] hover:text-white transition"
          title="Logout"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 no-print ${
          collapsed ? 'w-20' : 'w-[250px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[260px] max-w-[85vw] h-full z-10 shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
