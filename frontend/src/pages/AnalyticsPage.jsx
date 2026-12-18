import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Clock,
  Info,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { extractApiError, fetchAnalytics } from '../api/client';
import EmptyState from '../components/EmptyState';
import { useSettings } from '../context/SettingsContext';
import { formatConfidence, getGradeMeta } from '../utils/formatters';

export default function AnalyticsPage({ onNavigate }) {
  const { settings } = useSettings();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAnalytics();
      setAnalytics(data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const precision = settings.probabilityPrecision ?? 1;
  const total = analytics?.total_screenings ?? 0;
  const distribution = analytics?.grade_distribution ?? [];
  const dailyVolume = analytics?.daily_volume ?? [];
  const checkpoint = analytics?.checkpoint_metrics;

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#9B2C2C]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadAnalytics}
            className="rounded border border-red-300 bg-white px-2.5 py-1 font-medium text-[#9B2C2C]"
          >
            Retry
          </button>
        </div>
      )}

      {/* Aggregate Telemetry Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Total Stored Screenings</span>
            <BarChart3 className="h-4 w-4 text-navy" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-ink tabular-nums">
            {loading && !analytics ? '—' : total}
          </div>
          <div className="mt-1 text-xs text-muted">All metrics computed from SQLite records</div>
        </div>

        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Mean Top Softmax Confidence</span>
            <TrendingUp className="h-4 w-4 text-teal" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-ink tabular-nums">
            {analytics?.average_confidence !== null && analytics?.average_confidence !== undefined
              ? formatConfidence(analytics.average_confidence, precision)
              : '—'}
          </div>
          <div className="mt-1 text-xs text-muted">Across completed screenings</div>
        </div>

        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Mean Inference Latency</span>
            <Clock className="h-4 w-4 text-navy" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-ink tabular-nums">
            {analytics?.average_inference_ms !== null &&
            analytics?.average_inference_ms !== undefined
              ? `${analytics.average_inference_ms.toFixed(1)} ms`
              : '—'}
          </div>
          <div className="mt-1 text-xs text-muted">ResNet-50 forward pass duration</div>
        </div>
      </section>

      {total === 0 && !loading ? (
        <EmptyState
          icon={BarChart3}
          title="No screening analytics available yet"
          description="Screening trends, grade distributions, and prediction frequencies are generated strictly from real stored predictions. Analyze retinal images to populate analytics."
          actionLabel="Go to New Screening"
          onAction={() => onNavigate('new-screening')}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Grade Distribution */}
            <section className="lg:col-span-6 rounded-lg border border-line bg-surface p-5 shadow-card">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-ink">Grade Distribution</h2>
                  <p className="text-xs text-muted">Prediction count across DR severity classes</p>
                </div>
                <button
                  type="button"
                  onClick={loadAnalytics}
                  disabled={loading}
                  className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-canvas"
                >
                  <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={distribution}
                    margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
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
                      formatter={(val, _name, item) => [
                        `${val} (${item.payload.percentage.toFixed(1)}%)`,
                        'Screenings',
                      ]}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '6px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={42}>
                      {distribution.map((entry) => (
                        <Cell key={`dist-${entry.grade}`} fill={getGradeMeta(entry.grade).color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Screening Volume Trends */}
            <section className="lg:col-span-6 rounded-lg border border-line bg-surface p-5 shadow-card">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-ink">Screening Volume Trends</h2>
                <p className="text-xs text-muted">Daily screening volume grouped by UTC date</p>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={dailyVolume}
                    margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="date"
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
                    <Line
                      type="monotone"
                      dataKey="count"
                      stroke="#187F83"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#163A5F', strokeWidth: 0 }}
                      activeDot={{ r: 6, fill: '#187F83' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Prediction Frequency & Class-wise Breakdown Table */}
          <section className="rounded-lg border border-line bg-surface p-5 shadow-card">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-ink">Prediction Frequency by Class</h2>
              <p className="text-xs text-muted">
                Observed screening count, share of total volume, and average model confidence per class
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="pb-2.5 pr-4 font-medium">Grade</th>
                    <th className="pb-2.5 pr-4 font-medium">Class Name</th>
                    <th className="pb-2.5 pr-4 font-medium">Observed Count</th>
                    <th className="pb-2.5 pr-4 font-medium">Frequency (%)</th>
                    <th className="pb-2.5 font-medium">Mean Softmax Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {distribution.map((row) => (
                    <tr key={row.grade}>
                      <td className="py-2.5 pr-4 font-medium text-ink tabular-nums">
                        Grade {row.grade}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span className="inline-flex items-center gap-2 font-medium text-ink">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: getGradeMeta(row.grade).color }}
                            aria-hidden="true"
                          />
                          {row.label}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-ink tabular-nums">{row.count}</td>
                      <td className="py-2.5 pr-4 text-ink tabular-nums">
                        {row.percentage.toFixed(1)}%
                      </td>
                      <td className="py-2.5 text-ink tabular-nums">
                        {row.avg_confidence !== null && row.avg_confidence !== undefined
                          ? formatConfidence(row.avg_confidence, precision)
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Checkpoint Metrics Transparency Box */}
      {checkpoint && (
        <section className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="mb-3 flex items-center gap-2">
            <Info className="h-4 w-4 text-navy" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ink">
              Model Checkpoint Evaluation Metrics
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-md border border-line bg-canvas/50 p-3.5">
              <div className="text-[11px] font-medium text-muted">Test Accuracy (Checkpoint)</div>
              <div className="mt-1 text-base font-semibold text-ink tabular-nums">
                {checkpoint.test_accuracy !== null
                  ? `${(checkpoint.test_accuracy * 100).toFixed(2)}%`
                  : 'Not available'}
              </div>
            </div>
            <div className="rounded-md border border-line bg-canvas/50 p-3.5">
              <div className="text-[11px] font-medium text-muted">
                Quadratic Weighted Kappa (Test)
              </div>
              <div className="mt-1 text-base font-semibold text-ink tabular-nums">
                {checkpoint.quadratic_weighted_kappa !== null
                  ? checkpoint.quadratic_weighted_kappa.toFixed(4)
                  : 'Not available'}
              </div>
            </div>
            <div className="rounded-md border border-line bg-canvas/50 p-3.5">
              <div className="text-[11px] font-medium text-muted">Validation Accuracy</div>
              <div className="mt-1 text-sm font-medium text-muted">
                {checkpoint.validation_accuracy !== null
                  ? `${(checkpoint.validation_accuracy * 100).toFixed(2)}%`
                  : 'Not stored in checkpoint'}
              </div>
            </div>
            <div className="rounded-md border border-line bg-canvas/50 p-3.5">
              <div className="text-[11px] font-medium text-muted">Per-Class Test Metrics</div>
              <div className="mt-1 text-sm font-medium text-muted">
                {checkpoint.per_class_metrics_available ? 'Available' : 'Not stored in checkpoint'}
              </div>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-muted">{checkpoint.notes}</p>
        </section>
      )}
    </div>
  );
}
