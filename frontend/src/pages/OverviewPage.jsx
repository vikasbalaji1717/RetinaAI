import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  FileSearch,
  RefreshCw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { deleteScreening, extractApiError, fetchOverview } from '../api/client';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import GradeBadge from '../components/GradeBadge';
import ScreeningDetailModal from '../components/ScreeningDetailModal';
import { useSettings } from '../context/SettingsContext';
import { formatConfidence, formatTimestamp, getGradeMeta } from '../utils/formatters';

export default function OverviewPage({ health, onNavigate }) {
  const { settings } = useSettings();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedScreening, setSelectedScreening] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchOverview();
      setOverview(data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteScreening(deleteTarget.id);
      setDeleteTarget(null);
      setSelectedScreening(null);
      await loadOverview();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const precision = settings.probabilityPrecision ?? 1;
  const totalScreenings = overview?.total_screenings ?? 0;
  const gradeCounts = overview?.grade_counts ?? [0, 1, 2, 3, 4].map((g) => ({
    grade: g,
    label: getGradeMeta(g).label,
    count: 0,
    percentage: 0,
  }));
  const recentScreenings = overview?.recent_screenings ?? [];

  const modelLoaded = overview?.model_status?.loaded ?? health?.model_loaded ?? false;
  const backendConnected = Boolean(health?.database_connected) && !error;

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#9B2C2C]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 rounded border border-red-300 bg-white px-2.5 py-1 font-medium text-[#9B2C2C] hover:bg-red-50"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {/* Top Operational Status & KPI Row */}
      <section aria-label="Operational Summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Total Screenings</span>
            <Activity className="h-4 w-4 text-teal" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-ink tabular-nums">
            {loading && !overview ? '—' : totalScreenings}
          </div>
          <div className="mt-1 text-xs text-muted">
            Stored in local SQLite registry
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Model Availability</span>
            <Cpu className="h-4 w-4 text-navy" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            {modelLoaded ? (
              <CheckCircle2 className="h-5 w-5 text-clinicalSuccess shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-5 w-5 text-clinicalWarning shrink-0" aria-hidden="true" />
            )}
            <span className="text-base font-semibold text-ink">
              {modelLoaded ? 'ResNet-50 Ready' : 'Unavailable'}
            </span>
          </div>
          <div className="mt-1 text-xs text-muted">
            Device: {(overview?.model_status?.device || health?.device || '—').toUpperCase()} ·{' '}
            {overview?.model_status?.input_size || 224}×{overview?.model_status?.input_size || 224}
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Backend Connection</span>
            <Database className="h-4 w-4 text-teal" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            {backendConnected ? (
              <CheckCircle2 className="h-5 w-5 text-clinicalSuccess shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-5 w-5 text-[#B83232] shrink-0" aria-hidden="true" />
            )}
            <span className="text-base font-semibold text-ink">
              {backendConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <div className="mt-1 text-xs text-muted">
            FastAPI + SQLite persistence {health?.database_connected ? 'online' : 'unreachable'}
          </div>
        </div>

        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Last Screening Activity</span>
            <Eye className="h-4 w-4 text-navy" aria-hidden="true" />
          </div>
          <div className="mt-2 text-sm font-semibold text-ink tabular-nums">
            {overview?.last_screening_at
              ? formatTimestamp(overview.last_screening_at, settings.timestampFormat)
              : 'No screenings yet'}
          </div>
          <div className="mt-1 text-xs text-muted">
            <button
              type="button"
              onClick={() => onNavigate('new-screening')}
              className="inline-flex items-center gap-1 font-medium text-teal hover:text-teal-dark focus-visible:outline-none focus-visible:underline"
            >
              Launch new screening <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </section>

      {/* Grade-Wise Prediction Counts */}
      <section aria-label="Grade-wise Prediction Counts" className="rounded-lg border border-line bg-surface p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink">Grade-Wise Prediction Counts</h2>
            <p className="text-xs text-muted">
              Cumulative counts across all stored screening records (Grades 0–4)
            </p>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-canvas disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {gradeCounts.map((item) => {
            const meta = getGradeMeta(item.grade);
            return (
              <div
                key={item.grade}
                className="rounded-md border border-line bg-canvas/50 p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted">Grade {item.grade}</span>
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: meta.color }}
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-0.5 text-sm font-semibold text-ink">{item.label}</div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-xl font-semibold text-ink tabular-nums">{item.count}</span>
                  <span className="text-xs text-muted tabular-nums">
                    {item.percentage.toFixed(1)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Distribution Chart & Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-ink">DR Grade Distribution</h2>
            <p className="text-xs text-muted">
              Observed distribution from stored ResNet-50 screenings
            </p>
          </div>

          {totalScreenings === 0 ? (
            <EmptyState
              icon={Activity}
              title="No screening data recorded"
              description="Distribution metrics will appear here once retinal fundus images are analyzed."
              actionLabel="Analyze First Image"
              onAction={() => onNavigate('new-screening')}
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={gradeCounts}
                  margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#182B3A', fontSize: 11 }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#718096', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val) => [val, 'Screenings']}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={38}>
                    {gradeCounts.map((entry) => (
                      <Cell key={`bar-${entry.grade}`} fill={getGradeMeta(entry.grade).color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="lg:col-span-7 rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">Recent Screening Activity</h2>
              <p className="text-xs text-muted">
                Latest five records persisted in SQLite (no patient PII stored)
              </p>
            </div>
            {totalScreenings > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal hover:text-teal-dark"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {recentScreenings.length === 0 ? (
            <EmptyState
              icon={FileSearch}
              title="No recent screenings"
              description="Upload a retinal fundus image on the New Screening page to run ResNet-50 inference and store a screening record."
              actionLabel="Go to New Screening"
              onAction={() => onNavigate('new-screening')}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="pb-2.5 pr-3 font-medium">ID</th>
                    <th className="pb-2.5 pr-3 font-medium">Filename</th>
                    <th className="pb-2.5 pr-3 font-medium">Predicted Grade</th>
                    <th className="pb-2.5 pr-3 font-medium">Confidence</th>
                    <th className="pb-2.5 pr-3 font-medium">Timestamp</th>
                    <th className="pb-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {recentScreenings.map((item) => (
                    <tr key={item.id} className="hover:bg-canvas/60">
                      <td className="py-2.5 pr-3 font-medium text-ink tabular-nums">{item.id}</td>
                      <td className="max-w-[160px] truncate py-2.5 pr-3 text-ink" title={item.filename}>
                        {item.filename}
                      </td>
                      <td className="py-2.5 pr-3">
                        <GradeBadge grade={item.predicted_grade} label={item.grade_name} />
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-ink tabular-nums">
                        {formatConfidence(item.confidence, precision)}
                      </td>
                      <td className="py-2.5 pr-3 text-muted tabular-nums whitespace-nowrap">
                        {formatTimestamp(item.created_at, settings.timestampFormat)}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedScreening(item)}
                          className="rounded border border-line bg-surface px-2.5 py-1 text-xs font-medium text-navy hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <ScreeningDetailModal
        screening={selectedScreening}
        onClose={() => setSelectedScreening(null)}
        onRequestDelete={(rec) => setDeleteTarget(rec)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Screening Record"
        message={
          deleteTarget
            ? `Permanently remove screening ${deleteTarget.id} (${deleteTarget.filename}) from the local SQLite database? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Record"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
