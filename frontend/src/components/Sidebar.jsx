import React from 'react';
import {
  BarChart3,
  Cpu,
  Eye,
  History,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'new-screening', label: 'New Screening', icon: Eye },
  { id: 'history', label: 'Screening History', icon: History },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'model-info', label: 'Model Information', icon: Cpu },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function RetinaLogo({ collapsed }) {
  return (
    <div className="flex items-center gap-3 overflow-hidden">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/10 border border-white/15">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8.5" stroke="#38B2AC" strokeWidth="2" />
          <circle cx="12" cy="12" r="3.5" fill="#FFFFFF" />
          <path d="M12 2V5M12 19V22M2 12H5M19 12H22" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="text-sm font-semibold tracking-tight text-white">RetinaAI</div>
          <div className="truncate text-[11px] text-slate-300">Ophthalmology Screening</div>
        </div>
      )}
    </div>
  );
}

export default function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const renderNavList = (isCollapsed) => (
    <nav aria-label="Primary Navigation" className="flex-1 space-y-1 px-2.5 py-4">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activePage === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onNavigate(item.id);
              onCloseMobile();
            }}
            title={isCollapsed ? item.label : undefined}
            aria-current={isActive ? 'page' : undefined}
            className={`group relative flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
              isActive
                ? 'bg-white/12 text-white'
                : 'text-slate-200/85 hover:bg-white/8 hover:text-white'
            } ${isCollapsed ? 'justify-center px-2' : ''}`}
          >
            {isActive && (
              <span
                className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-teal"
                aria-hidden="true"
              />
            )}
            <Icon
              className={`h-4 w-4 shrink-0 ${
                isActive ? 'text-[#5EEAD4]' : 'text-slate-300 group-hover:text-white'
              }`}
              aria-hidden="true"
            />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
          </button>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 z-30 bg-navy text-white border-r border-navy-dark transition-[width] duration-200 ${
          collapsed ? 'md:w-16' : 'md:w-64'
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-white/10 px-4 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <RetinaLogo collapsed={collapsed} />
        </div>

        {renderNavList(collapsed)}

        <div className="border-t border-white/10 p-2.5">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 max-w-[80vw] flex-col bg-navy text-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
              <RetinaLogo collapsed={false} />
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavList(false)}
            <div className="border-t border-white/10 px-4 py-3 text-[11px] text-slate-300">
              Research &amp; Educational Screening Tool
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
