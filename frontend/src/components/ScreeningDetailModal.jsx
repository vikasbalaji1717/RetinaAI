import React, { useEffect, useState } from 'react';
import { Clock, FileImage, Info, Trash2, X } from 'lucide-react';
import { getScreeningThumbnailUrl } from '../api/client';
import { useSettings } from '../context/SettingsContext';
import { formatBytes, formatConfidence, formatTimestamp } from '../utils/formatters';
import GradeBadge from './GradeBadge';
import ProbabilityChart from './ProbabilityChart';

export default function ScreeningDetailModal({ screening, onClose, onRequestDelete }) {
  const { settings } = useSettings();
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [screening?.id]);

  useEffect(() => {
    if (!screening) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [screening, onClose]);

  if (!screening) return null;

  const precision = settings.probabilityPrecision ?? 1;
  const isLowConfidence = screening.confidence < (settings.lowConfidenceThreshold ?? 0.6);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="screening-detail-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 id="screening-detail-title" className="text-base font-semibold text-ink tabular-nums">
                Screening {screening.id}
              </h2>
              <GradeBadge grade={screening.predicted_grade} label={screening.grade_name} />
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Recorded {formatTimestamp(screening.created_at, settings.timestampFormat)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close screening details"
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-3">
              <div className="overflow-hidden rounded-md border border-line bg-slate-950 flex items-center justify-center aspect-square">
                {screening.has_thumbnail && !imgError ? (
                  <img
                    src={getScreeningThumbnailUrl(screening.id)}
                    alt={`Retinal fundus preview for ${screening.filename}`}
                    className="h-full w-full object-contain"
                    onError={() => setImgError(true)}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center text-slate-400">
                    <FileImage className="mb-2 h-8 w-8" aria-hidden="true" />
                    <span className="text-xs">Image preview unavailable</span>
                  </div>
                )}
              </div>

              <div className="rounded-md border border-line bg-canvas/60 p-3.5 text-xs space-y-2">
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Filename</span>
                  <span className="truncate font-medium text-ink" title={screening.filename}>
                    {screening.filename}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Dimensions</span>
                  <span className="font-medium text-ink tabular-nums">
                    {screening.image_width} × {screening.image_height} px
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Format &amp; Size</span>
                  <span className="font-medium text-ink tabular-nums">
                    {screening.image_format} · {formatBytes(screening.file_size_bytes)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Inference Time</span>
                  <span className="font-medium text-ink tabular-nums">
                    {screening.inference_time_ms.toFixed(1)} ms
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-line bg-canvas/50 p-4">
                  <div className="text-xs font-medium text-muted">Predicted DR Grade</div>
                  <div className="mt-1.5 text-lg font-semibold text-ink">
                    Grade {screening.predicted_grade} — {screening.grade_name}
                  </div>
                </div>
                <div className="rounded-md border border-line bg-canvas/50 p-4">
                  <div className="text-xs font-medium text-muted">Top Softmax Confidence</div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-lg font-semibold text-ink tabular-nums">
                      {formatConfidence(screening.confidence, precision)}
                    </span>
                    {isLowConfidence && (
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-[#9A691B] border border-amber-200">
                        Below threshold
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-line bg-surface p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Five-Class Probability Distribution
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    ResNet-50 Softmax
                  </span>
                </div>
                <ProbabilityChart
                  probabilities={screening.probabilities}
                  predictedGrade={screening.predicted_grade}
                />
              </div>

              <div className="flex items-start gap-2.5 rounded-md border border-line bg-canvas p-3.5 text-xs text-muted">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-navy" aria-hidden="true" />
                <p className="leading-relaxed">
                  Softmax probabilities reflect model output distribution across the five APTOS DR
                  classes and do not represent calibrated clinical certainty or a medical diagnosis.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-line bg-canvas/50 px-6 py-3.5">
          {onRequestDelete ? (
            <button
              type="button"
              onClick={() => onRequestDelete(screening)}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-surface px-3 py-1.5 text-xs font-medium text-[#B83232] transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete Record
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-navy px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-navy-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
