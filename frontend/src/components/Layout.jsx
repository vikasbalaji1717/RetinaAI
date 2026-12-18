import React, { useState } from 'react';
import { useSettings } from '../context/SettingsContext';
import Sidebar from './Sidebar';
import TopHeader from './TopHeader';

export default function Layout({
  activePage,
  onNavigate,
  pageMeta,
  health,
  healthLoading,
  onRefreshHealth,
  children,
}) {
  const { settings } = useSettings();
  const [collapsed, setCollapsed] = useState(Boolean(settings.sidebarCollapsedDefault));
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Sidebar
        activePage={activePage}
        onNavigate={onNavigate}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-200 ${
          collapsed ? 'md:pl-16' : 'md:pl-64'
        }`}
      >
        <TopHeader
          title={pageMeta.title}
          subtitle={pageMeta.subtitle}
          health={health}
          healthLoading={healthLoading}
          onRefreshHealth={onRefreshHealth}
          onOpenMobileMenu={() => setMobileOpen(true)}
          activePage={activePage}
          onNavigate={onNavigate}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
