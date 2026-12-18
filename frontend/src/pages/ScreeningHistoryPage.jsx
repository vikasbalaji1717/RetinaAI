import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FilterX,
  History,
  Search,
  Trash2,
} from 'lucide-react';
import {
  deleteScreening,
  extractApiError,
  fetchScreenings,
  getExportUrl,
} from '../api/client';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import GradeBadge from '../components/GradeBadge';
import ScreeningDetailModal from '../components/ScreeningDetailModal';
import { useSettings } from '../context/SettingsContext';
import { formatConfidence, formatTimestamp, GRADE_META } from '../utils/formatters';

const PAGE_SIZE = 15;

export default function ScreeningHistoryPage({ onNavigate }) {
  const { settings } = useSettings();
  const [search, setSearch] = useState('');
  const [grade, setGrade] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [offset, setOffset] = useState(0);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedScreening, setSelectedScreening] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchScreenings({
        search: search.trim() || undefined,
        grade: grade !== '' ? Number(grade) : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setItems(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [search, grade, dateFrom, dateTo, offset]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const hasActiveFilters = Boolean(search.trim() || grade !== '' || dateFrom || dateTo);

  const clearFilters = () => {
    setSearch('');
    setGrade('');
    setDateFrom('');
    setDateTo('');
    setOffset(0);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteScreening(deleteTarget.id);
      setDeleteTarget(null);
      if (selectedScreening?.id === deleteTarget.id) {
        setSelectedScreening(null);
      }
      if (items.length === 1 && offset > 0) {
        setOffset(Math.max(0, offset - PAGE_SIZE));
      } else {
        await loadHistory();
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const precision = settings.probabilityPrecision ?? 1;
  const startIdx = total === 0 ? 0 : offset + 1;
  const endIdx = Math.min(offset + items.length, total);

  return (
    <div className="space-y-5">
      {/* Search & Filter Bar */}
      <section aria-label="Filter screening history" className="rounded-lg border border-line bg-surface p-4 shadow-card">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-4">
            <label htmlFor="history-search" className="mb-1 block text-xs font-medium text-muted">
              Search ID or Filename
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="history-search"
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setOffset(0);
                }}
                placeholder="e.g. SCR- or fundus.png"
                className="w-full rounded-md border border-line bg-surface py-2 pl-9 pr-3 text-xs text-ink placeholder:text-muted/70 focus:border-teal focus:outline-none focus:ring-1 focus:ring-teal"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="history-grade" className="mb-1 block text-xs font-medium text-muted">
              Predicted Grade
            </label>
            <select
              id="history-grade"
              value={grade}
              onChange={(e) => {
                setGrade(e.target.value);
                setOffset(0);
              }}
              className="w-full rounded-md border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-teal focus:outline-none focus:ring-1 focus:ring-teal"
            >
              <option value="">All DR Grades</option>
              {GRADE_META.map((g) => (
                <option key={g.grade} value={String(g.grade)}>
                  Grade {g.grade}: {g.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="history-date-from" className="mb-1 block text-xs font-medium text-muted">
              From Date
            </label>
            <input
              id="history-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setOffset(0);
              }}
              className="w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink focus:border-teal focus:outline-none focus:ring-1 focus:ring-teal"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="history-date-to" className="mb-1 block text-xs font-medium text-muted">
              To Date
            </label>
            <input
              id="history-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setOffset(0);
              }}
              className="w-full rounded-md border border-line bg-surface px-2.5 py-2 text-xs text-ink focus:border-teal focus:outline-none focus:ring-1 focus:ring-teal"
            />
          </div>

          <div className="flex items-center gap-2 md:col-span-1 md:justify-end">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                title="Clear all filters"
                aria-label="Clear all filters"
                className="inline-flex h-[34px] items-center justify-center rounded-md border border-line bg-canvas px-2.5 text-xs font-medium text-ink hover:bg-slate-200/70"
              >
                <FilterX className="h-4 w-4" />
              </button>
            )}
            <a
              href={getExportUrl('csv')}
              download
              title="Export screening history as CSV"
              className="inline-flex h-[34px] items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-xs font-medium text-navy hover:bg-canvas"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="md:hidden lg:inline">CSV</span>
            </a>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#9B2C2C]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Results Table */}
      <section className="rounded-lg border border-line bg-surface shadow-card overflow-hidden">
        {loading && items.length === 0 ? (
          <div className="px-6 py-14 text-center text-xs text-muted">
            Loading screening records from SQLite...
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            {hasActiveFilters ? (
              <EmptyState
                icon={Search}
                title="No matching screening records"
                description="No stored screenings match your current search or grade/date filters."
                actionLabel="Reset Filters"
                onAction={clearFilters}
              />
            ) : (
              <EmptyState
                icon={History}
                title="Screening history is empty"
                description="Analyzed retinal images will appear here with their ResNet-50 grade predictions and timestamps."
                actionLabel="Start New Screening"
                onAction={() => onNavigate('new-screening')}
              />
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-canvas/70 text-muted">
                  <tr>
                    <th className="px-4 py-3 font-medium">Screening ID</th>
                    <th className="px-4 py-3 font-medium">Image Filename</th>
                    <th className="px-4 py-3 font-medium">Predicted DR Grade</th>
                    <th className="px-4 py-3 font-medium">Confidence</th>
                    <th className="px-4 py-3 font-medium">Date &amp; Time</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-canvas/50">
                      <td className="px-4 py-3 font-medium text-ink tabular-nums whitespace-nowrap">
                        {item.id}
                      </td>
                      <td className="max-w-[240px] truncate px-4 py-3 text-ink" title={item.filename}>
                        {item.filename}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <GradeBadge grade={item.predicted_grade} label={item.grade_name} />
                      </td>
                      <td className="px-4 py-3 font-medium text-ink tabular-nums whitespace-nowrap">
                        {formatConfidence(item.confidence, precision)}
                      </td>
                      <td className="px-4 py-3 text-muted tabular-nums whitespace-nowrap">
                        {formatTimestamp(item.created_at, settings.timestampFormat)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedScreening(item)}
                            className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2.5 py-1 text-xs font-medium text-navy hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            View Details
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Delete screening ${item.id}`}
                            className="inline-flex items-center rounded border border-line bg-surface p-1 text-muted hover:border-red-200 hover:bg-red-50 hover:text-[#B83232] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-canvas/40 px-4 py-3 text-xs text-muted">
              <span className="tabular-nums">
                Showing {startIdx}–{endIdx} of {total} screening{total === 1 ? '' : 's'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={offset === 0 || loading}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                  className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2.5 py-1 font-medium text-ink hover:bg-canvas disabled:opacity-45"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={offset + PAGE_SIZE >= total || loading}
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                  className="inline-flex items-center gap-1 rounded border border-line bg-surface px-2.5 py-1 font-medium text-ink hover:bg-canvas disabled:opacity-45"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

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
            ? `Permanently delete screening ${deleteTarget.id} (${deleteTarget.filename})? This removes both the database record and stored preview thumbnail.`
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
