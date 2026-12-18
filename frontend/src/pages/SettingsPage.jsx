import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  RefreshCw,
  RotateCcw,
  Shield,
  Sliders,
  Trash2,
} from 'lucide-react';
import {
  clearAllScreenings,
  extractApiError,
  fetchHealth,
  getExportUrl,
} from '../api/client';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusPill from '../components/StatusPill';
import { useSettings } from '../context/SettingsContext';

export default function SettingsPage({ health, onHealthUpdated }) {
  const { settings, updateSetting, resetSettings } = useSettings();
  const [testingConn, setTestingConn] = useState(false);
  const [connMessage, setConnMessage] = useState('');
  const [connError, setConnError] = useState('');

  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearStatus, setClearStatus] = useState('');

  const handleTestConnection = async () => {
    setTestingConn(true);
    setConnMessage('');
    setConnError('');
    try {
      const data = await fetchHealth();
      onHealthUpdated(data);
      setConnMessage(
        `Backend responded (${data.status}). Model loaded: ${
          data.model_loaded ? 'Yes' : 'No'
        } · Device: ${data.device.toUpperCase()}.`
      );
    } catch (err) {
      onHealthUpdated(null);
      setConnError(extractApiError(err));
    } finally {
      setTestingConn(false);
    }
  };

  const handleClearHistory = async () => {
    setClearing(true);
    setClearStatus('');
    try {
      const res = await clearAllScreenings();
      setClearDialogOpen(false);
      setClearStatus(
        `Cleared ${res.deleted_count ?? 0} screening record(s) from SQLite storage.`
      );
    } catch (err) {
      setConnError(extractApiError(err));
      setClearDialogOpen(false);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Display & Screening Preferences */}
      <section className="rounded-lg border border-line bg-surface p-5 shadow-card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-navy" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-ink">Interface Preferences</h2>
              <p className="text-xs text-muted">
                Saved locally in browser storage for clinical review ergonomics
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetSettings}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="pref-precision"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Probability Display Precision
            </label>
            <select
              id="pref-precision"
              value={settings.probabilityPrecision}
              onChange={(e) => updateSetting('probabilityPrecision', Number(e.target.value))}
              className="w-full rounded-md border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-teal focus:outline-none focus:ring-1 focus:ring-teal"
            >
              <option value={1}>1 decimal place (e.g. 84.2%)</option>
              <option value={2}>2 decimal places (e.g. 84.23%)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pref-timestamp"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Timestamp Display Format
            </label>
            <select
              id="pref-timestamp"
              value={settings.timestampFormat}
              onChange={(e) => updateSetting('timestampFormat', e.target.value)}
              className="w-full rounded-md border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-teal focus:outline-none focus:ring-1 focus:ring-teal"
            >
              <option value="local">Local Browser Time</option>
              <option value="utc">UTC / ISO Standard</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pref-threshold"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Low-Confidence Review Flag Threshold
            </label>
            <select
              id="pref-threshold"
              value={settings.lowConfidenceThreshold}
              onChange={(e) => updateSetting('lowConfidenceThreshold', Number(e.target.value))}
              className="w-full rounded-md border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-teal focus:outline-none focus:ring-1 focus:ring-teal"
            >
              <option value={0.5}>50% (Flag predictions below 50%)</option>
              <option value={0.6}>60% (Flag predictions below 60%)</option>
              <option value={0.7}>70% (Flag predictions below 70%)</option>
              <option value={0.8}>80% (Flag predictions below 80%)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pref-sidebar"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Default Sidebar State on Startup
            </label>
            <select
              id="pref-sidebar"
              value={settings.sidebarCollapsedDefault ? 'collapsed' : 'expanded'}
              onChange={(e) =>
                updateSetting('sidebarCollapsedDefault', e.target.value === 'collapsed')
              }
              className="w-full rounded-md border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-teal focus:outline-none focus:ring-1 focus:ring-teal"
            >
              <option value="expanded">Expanded (Labels visible)</option>
              <option value="collapsed">Collapsed (Icon rail)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Backend Connection & Diagnostics */}
      <section className="rounded-lg border border-line bg-surface p-5 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-teal" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-ink">Backend Service Diagnostics</h2>
              <p className="text-xs text-muted">
                Verify FastAPI inference availability, ResNet-50 checkpoint load, and SQLite health
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testingConn}
            className="inline-flex items-center gap-1.5 rounded-md bg-navy px-3.5 py-2 text-xs font-medium text-white hover:bg-navy-light disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${testingConn ? 'animate-spin' : ''}`} />
            Test Connection
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-md border border-line bg-canvas/50 p-3.5">
            <div className="mb-1.5 text-muted">API Reachability</div>
            <StatusPill
              variant={health ? 'success' : 'error'}
              label={health ? 'Connected' : 'Unreachable'}
            />
          </div>
          <div className="rounded-md border border-line bg-canvas/50 p-3.5">
            <div className="mb-1.5 text-muted">ResNet-50 Checkpoint</div>
            <StatusPill
              variant={health?.model_loaded ? 'success' : 'warning'}
              label={health?.model_loaded ? 'Loaded' : 'Not Loaded'}
            />
          </div>
          <div className="rounded-md border border-line bg-canvas/50 p-3.5">
            <div className="mb-1.5 text-muted">SQLite Registry</div>
            <StatusPill
              variant={health?.database_connected ? 'success' : 'error'}
              label={health?.database_connected ? 'Connected' : 'Disconnected'}
            />
          </div>
        </div>

        {connMessage && (
          <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-[#16845B]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{connMessage}</span>
          </div>
        )}

        {connError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#9B2C2C]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{connError}</span>
          </div>
        )}
      </section>

      {/* Data Export & Registry Maintenance */}
      <section className="rounded-lg border border-line bg-surface p-5 shadow-card space-y-4">
        <div className="flex items-center gap-2 border-b border-line pb-3">
          <Shield className="h-4 w-4 text-navy" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Data Export &amp; Privacy Governance
            </h2>
            <p className="text-xs text-muted">
              Export local non-PII screening records or clear the SQLite registry
            </p>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-muted">
          RetinaAI does not collect, process, or store patient names, medical record numbers, or
          clinical identifiers. Model checkpoint files reside exclusively on the backend server and
          are never exposed to browser clients.
        </p>

        {clearStatus && (
          <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-[#16845B]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{clearStatus}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={getExportUrl('csv')}
              download
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3.5 py-2 text-xs font-medium text-navy hover:bg-canvas"
            >
              <Download className="h-3.5 w-3.5" />
              Export History (CSV)
            </a>
            <a
              href={getExportUrl('json')}
              download
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3.5 py-2 text-xs font-medium text-navy hover:bg-canvas"
            >
              <Download className="h-3.5 w-3.5" />
              Export History (JSON)
            </a>
          </div>

          <button
            type="button"
            onClick={() => setClearDialogOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-surface px-3.5 py-2 text-xs font-medium text-[#B83232] hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All Screening Records
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={clearDialogOpen}
        title="Clear All Screening Records"
        message="This will permanently delete every stored screening record and preview thumbnail from the local SQLite database. Export your records first if you need an archive."
        confirmLabel="Clear All Records"
        destructive
        busy={clearing}
        onConfirm={handleClearHistory}
        onCancel={() => setClearDialogOpen(false)}
      />
    </div>
  );
}
