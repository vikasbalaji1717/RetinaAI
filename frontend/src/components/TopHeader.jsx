import React from 'react';
import { Eye, Menu, RefreshCw } from 'lucide-react';
import StatusPill from './StatusPill';

export default function TopHeader({
  title,
  subtitle,
  health,
  healthLoading,
  onRefreshHealth,
  onOpenMobileMenu,
  activePage,
  onNavigate,
}) {
  const isConnected = Boolean(health && health.database_connected);
  const isModelReady = Boolean(health && health.model_loaded);

  let backendVariant = 'neutral';
  let backendLabel = 'Checking API...';
  if (!healthLoading || health) {
    if (!health) {
      backendVariant = 'error';
      backendLabel = 'Backend Offline';
    } else if (isConnected && isModelReady) {
      backendVariant = 'success';
      backendLabel = 'API & Model Ready';
    } else if (isConnected) {
      backendVariant = 'warning';
      backendLabel = 'Model Unavailable';
    } else {
      backendVariant = 'error';
      backendLabel = 'Database Offline';
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface">
      <div className="flex min-h-[64px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex rounded-md border border-line bg-surface p-2 text-ink hover:bg-canvas md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold text-ink">{title}</h1>
            {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <div className="hidden sm:flex items-center gap-2">
            <StatusPill variant={backendVariant} label={backendLabel} />
            <button
              type="button"
              onClick={onRefreshHealth}
              disabled={healthLoading}
              title="Refresh backend connection status"
              aria-label="Refresh backend connection status"
              className="rounded-md border border-line bg-surface p-1.5 text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {activePage !== 'new-screening' && (
            <button
              type="button"
              onClick={() => onNavigate('new-screening')}
              className="inline-flex items-center gap-1.5 rounded-md bg-teal px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Screening</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
