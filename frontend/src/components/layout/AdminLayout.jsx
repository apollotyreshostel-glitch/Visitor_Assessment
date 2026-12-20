import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useSettings } from '../../context/SettingsContext';

export function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { settings } = useSettings();

  return (
    <div
      className="min-h-screen flex transition-colors overflow-x-hidden max-w-full"
      style={{ backgroundColor: 'var(--color-app-bg, var(--bg-soft, #FBFAFD))' }}
    >
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header onOpenMobile={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto fade-in-view">
          <Outlet />
        </main>
        <footer className="px-6 py-3 border-t border-[var(--border)] dark:border-slate-800 text-center text-xs text-[var(--gray-500)] dark:text-slate-400 no-print">
          {settings?.content?.footerText ||
            'Apollo Tyres Ltd. — Visitor Safety & Compliance Portal'}
        </footer>
      </div>
    </div>
  );
}
