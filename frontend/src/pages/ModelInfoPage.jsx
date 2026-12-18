import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  Layers,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { extractApiError, fetchModelInfo } from '../api/client';
import GradeBadge from '../components/GradeBadge';

export default function ModelInfoPage() {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadInfo = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchModelInfo();
      setInfo(data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInfo();
  }, [loadInfo]);

  if (loading && !info) {
    return (
      <div className="rounded-lg border border-line bg-surface p-8 text-center text-xs text-muted shadow-card">
        Loading ResNet-50 model specification...
      </div>
    );
  }

  if (error && !info) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#9B2C2C]"
      >
        <span>{error}</span>
        <button
          type="button"
          onClick={loadInfo}
          className="rounded border border-red-300 bg-white px-2.5 py-1 font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!info) return null;

  return (
    <div className="space-y-6">
      {/* Non-Clinical Validation Disclaimer */}
      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/90 px-5 py-4 text-xs text-[#7C5314]">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-clinicalWarning" aria-hidden="true" />
        <div>
          <div className="font-semibold text-[#66430E]">
            Research &amp; Educational Use Only — Not Clinically Validated
          </div>
          <p className="mt-1 leading-relaxed">{info.intended_use_notice}</p>
        </div>
      </div>

      {/* Architecture & Dataset Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-line bg-surface p-5 shadow-card space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-navy" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-ink">Architecture &amp; Runtime</h2>
            </div>
            {info.model_loaded ? (
              <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-[#16845B]">
                <CheckCircle2 className="h-3 w-3" /> Loaded
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-[#9A691B]">
                <AlertTriangle className="h-3 w-3" /> Unavailable
              </span>
            )}
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-4 border-b border-line/60 pb-2">
              <dt className="text-muted">Model Architecture</dt>
              <dd className="text-right font-medium text-ink">{info.architecture}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line/60 pb-2">
              <dt className="text-muted">Backbone</dt>
              <dd className="font-mono text-[11px] font-medium text-ink">{info.backbone}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line/60 pb-2">
              <dt className="text-muted">Classifier Head</dt>
              <dd className="font-mono text-[11px] font-medium text-ink">{info.classifier_head}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line/60 pb-2">
              <dt className="text-muted">Training Dataset</dt>
              <dd className="text-right font-medium text-ink">{info.dataset}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-line/60 pb-2">
              <dt className="text-muted">Input Resolution</dt>
              <dd className="font-medium text-ink tabular-nums">{info.input_resolution}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Execution Device</dt>
              <dd className="font-medium uppercase text-ink">{info.device}</dd>
            </div>
          </dl>
        </section>

        {/* Preprocessing Pipeline */}
        <section className="rounded-lg border border-line bg-surface p-5 shadow-card space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-teal" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-ink">Image Preprocessing Pipeline</h2>
            </div>
            <button
              type="button"
              onClick={loadInfo}
              className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>

          <ol className="space-y-2.5 text-xs">
            {info.preprocessing_steps.map((step, index) => (
              <li
                key={index}
                className="flex items-start gap-2.5 rounded-md border border-line bg-canvas/50 px-3 py-2.5"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-navy text-[11px] font-semibold text-white tabular-nums">
                  {index + 1}
                </span>
                <span className="leading-relaxed text-ink">{step}</span>
              </li>
            ))}
          </ol>

          <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
            <div className="rounded border border-line bg-canvas/40 p-2.5">
              <div className="text-[11px] text-muted">Normalization Mean</div>
              <div className="mt-0.5 font-mono text-[11px] font-medium text-ink">
                [{info.normalization_mean.join(', ')}]
              </div>
            </div>
            <div className="rounded border border-line bg-canvas/40 p-2.5">
              <div className="text-[11px] text-muted">Normalization Std</div>
              <div className="mt-0.5 font-mono text-[11px] font-medium text-ink">
                [{info.normalization_std.join(', ')}]
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Separate Validation vs Test Evaluation Metrics */}
      <section className="rounded-lg border border-line bg-surface p-5 shadow-card space-y-4">
        <div className="flex items-center gap-2 border-b border-line pb-3">
          <Database className="h-4 w-4 text-navy" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-ink">
            Evaluation Metrics (Test vs. Validation)
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-md border border-line bg-canvas/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-navy">
                Held-Out Test Set Metrics (Checkpoint)
              </h3>
              <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-[#16845B] border border-emerald-200">
                Verified in Artifact
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded border border-line bg-surface p-3">
                <div className="text-[11px] text-muted">Test Accuracy</div>
                <div className="mt-1 text-lg font-semibold text-ink tabular-nums">
                  {info.test_metrics.test_accuracy !== null
                    ? `${(info.test_metrics.test_accuracy * 100).toFixed(2)}%`
                    : 'Not available'}
                </div>
              </div>
              <div className="rounded border border-line bg-surface p-3">
                <div className="text-[11px] text-muted">Quadratic Weighted Kappa</div>
                <div className="mt-1 text-lg font-semibold text-ink tabular-nums">
                  {info.test_metrics.quadratic_weighted_kappa !== null
                    ? info.test_metrics.quadratic_weighted_kappa.toFixed(4)
                    : 'Not available'}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-line bg-canvas/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                Validation Set Metrics
              </h3>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-muted border border-line">
                Not Bundled
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded border border-line bg-surface p-3">
                <div className="text-[11px] text-muted">Validation Accuracy</div>
                <div className="mt-1 text-sm font-medium text-muted">
                  {info.validation_metrics.validation_accuracy !== null
                    ? `${(info.validation_metrics.validation_accuracy * 100).toFixed(2)}%`
                    : 'Not stored in checkpoint'}
                </div>
              </div>
              <div className="rounded border border-line bg-surface p-3">
                <div className="text-[11px] text-muted">Validation Loss</div>
                <div className="mt-1 text-sm font-medium text-muted">
                  {info.validation_metrics.validation_loss !== null
                    ? info.validation_metrics.validation_loss.toFixed(4)
                    : 'Not stored in checkpoint'}
                </div>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-muted">{info.validation_metrics_note}</p>
      </section>

      {/* Five Classification Grades */}
      <section className="rounded-lg border border-line bg-surface p-5 shadow-card space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-ink">
            Five Diabetic Retinopathy Classification Grades
          </h2>
          <p className="text-xs text-muted">
            Exact class index ordering preserved from training checkpoint (0 through 4)
          </p>
        </div>

        <div className="divide-y divide-line rounded-md border border-line">
          {info.grade_definitions.map((item) => (
            <div
              key={item.grade}
              className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-3">
                <GradeBadge grade={item.grade} label={item.name} />
              </div>
              <p className="text-xs text-muted sm:max-w-xl sm:text-right">{item.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
