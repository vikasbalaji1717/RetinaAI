import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileImage,
  Info,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { analyzeRetinalImage, extractApiError } from '../api/client';
import GradeBadge from '../components/GradeBadge';
import ProbabilityChart from '../components/ProbabilityChart';
import { useSettings } from '../context/SettingsContext';
import { formatBytes, formatConfidence, formatTimestamp } from '../utils/formatters';

const ACCEPTED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'];
const ACCEPTED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;

export default function NewScreeningPage({ health, onNavigate }) {
  const { settings } = useSettings();
  const fileInputRef = useRef(null);

  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [imageDimensions, setImageDimensions] = useState(null);
  const [validationError, setValidationError] = useState('');
  const [analysisError, setAnalysisError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const resetWorkspace = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl('');
    setImageDimensions(null);
    setValidationError('');
    setAnalysisError('');
    setResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [previewUrl]);

  const handleFileSelection = useCallback(
    (file) => {
      if (!file) return;
      setValidationError('');
      setAnalysisError('');
      setResult(null);

      const lowerName = file.name.toLowerCase();
      const hasValidExt = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
      const hasValidMime = !file.type || ACCEPTED_MIME_TYPES.has(file.type);

      if (!hasValidExt || !hasValidMime) {
        setValidationError(
          'Unsupported file type. Please select a PNG, JPG, JPEG, or WEBP retinal fundus image.'
        );
        return;
      }

      if (file.size === 0) {
        setValidationError('The selected file is empty.');
        return;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        setValidationError('File exceeds the 20 MB maximum upload limit.');
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const probe = new Image();
      probe.onload = () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setSelectedFile(file);
        setPreviewUrl(objectUrl);
        setImageDimensions({ width: probe.naturalWidth, height: probe.naturalHeight });
      };
      probe.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setValidationError('Unable to decode image preview. The file may be corrupted.');
      };
      probe.src = objectUrl;
    },
    [previewUrl]
  );

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (analyzing) return;
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) handleFileSelection(dropped);
  };

  const handleAnalyze = async () => {
    if (!selectedFile || analyzing) return;
    setAnalyzing(true);
    setAnalysisError('');
    try {
      const response = await analyzeRetinalImage(selectedFile);
      setResult(response);
    } catch (err) {
      setAnalysisError(extractApiError(err));
    } finally {
      setAnalyzing(false);
    }
  };

  const precision = settings.probabilityPrecision ?? 1;
  const threshold = settings.lowConfidenceThreshold ?? 0.6;
  const modelUnavailable = health && !health.model_loaded;

  return (
    <div className="space-y-6">
      {/* Page Intro Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-5 py-4 shadow-card">
        <div>
          <h2 className="text-base font-semibold text-ink">New Retinal Screening</h2>
          <p className="text-xs text-muted">
            Upload a retinal fundus photograph for ResNet-50 diabetic retinopathy grade classification.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted">
          <ShieldCheck className="h-4 w-4 text-teal" aria-hidden="true" />
          <span>No patient identifiers are collected or stored</span>
        </div>
      </div>

      {modelUnavailable && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-[#9A691B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            The backend reported that the ResNet-50 model checkpoint is not loaded. Verify model
            availability on the Model Information or Settings page before running analysis.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Image Upload & Preview */}
        <section className="lg:col-span-5 space-y-4">
          <div className="rounded-lg border border-line bg-surface p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">1. Retinal Image Upload</h3>
              <span className="text-[11px] font-medium text-muted">PNG, JPG, JPEG, WEBP · Max 20 MB</span>
            </div>

            <div
              role="button"
              tabIndex={0}
              aria-label="Upload retinal fundus image via drag and drop or file picker"
              onClick={() => !analyzing && fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !analyzing) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!analyzing) setDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragActive(false);
              }}
              onDrop={handleDrop}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed px-4 py-7 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                dragActive
                  ? 'border-teal bg-teal-soft/50'
                  : 'border-line bg-canvas/50 hover:border-navy/40 hover:bg-canvas'
              } ${analyzing ? 'pointer-events-none opacity-60' : ''}`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => handleFileSelection(e.target.files?.[0])}
              />
              <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-md border border-line bg-surface text-navy">
                <Upload className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-ink">
                Drop retinal fundus image here, or <span className="text-teal underline">browse</span>
              </p>
              <p className="mt-1 text-xs text-muted">
                Supported formats: PNG, JPG, JPEG, WEBP (up to 20 MB)
              </p>
            </div>

            {validationError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#9B2C2C]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Uploaded Image Preview & Metadata */}
            {selectedFile && previewUrl && (
              <div className="space-y-3 border-t border-line pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">Uploaded Image Preview</span>
                  <button
                    type="button"
                    onClick={resetWorkspace}
                    disabled={analyzing}
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear
                  </button>
                </div>

                <div className="overflow-hidden rounded-md border border-line bg-slate-950 flex items-center justify-center aspect-[4/3]">
                  <img
                    src={previewUrl}
                    alt={`Preview of ${selectedFile.name}`}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-line bg-canvas/60 p-3 text-xs">
                  <div className="col-span-2 flex justify-between gap-2">
                    <dt className="text-muted">Filename</dt>
                    <dd className="truncate font-medium text-ink" title={selectedFile.name}>
                      {selectedFile.name}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Resolution</dt>
                    <dd className="font-medium text-ink tabular-nums">
                      {imageDimensions ? `${imageDimensions.width} × ${imageDimensions.height}` : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">File Size</dt>
                    <dd className="font-medium text-ink tabular-nums">
                      {formatBytes(selectedFile.size)}
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            {analysisError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-[#9B2C2C]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{analysisError}</span>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={!selectedFile || analyzing}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-navy px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-navy-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Analyzing Image...</span>
                  </>
                ) : (
                  <span>Analyze Image</span>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Right Column: Prediction Results */}
        <section className="lg:col-span-7">
          <div className="h-full rounded-lg border border-line bg-surface p-5 shadow-card">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <h3 className="text-sm font-semibold text-ink">2. ResNet-50 Prediction Results</h3>
                <p className="text-xs text-muted">
                  Five-class diabetic retinopathy probability distribution from FastAPI inference
                </p>
              </div>
              {result && (
                <span className="inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-[#16845B]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Saved: {result.id}
                </span>
              )}
            </div>

            {analyzing ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Loader2 className="mb-3 h-8 w-8 animate-spin text-teal" aria-hidden="true" />
                <p className="text-sm font-medium text-ink">Running ResNet-50 Forward Pass</p>
                <p className="mt-1 text-xs text-muted">
                  Resizing to 224×224 RGB, normalizing channels, and computing softmax probabilities...
                </p>
              </div>
            ) : !result ? (
              <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-line bg-canvas/40 px-6 py-16 text-center">
                <FileImage className="mb-3 h-9 w-9 text-muted" aria-hidden="true" />
                <h4 className="text-sm font-semibold text-ink">Awaiting Retinal Image Analysis</h4>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">
                  Select a retinal fundus image on the left and click <strong>Analyze Image</strong> to
                  view the predicted DR grade, top softmax probability, and five-class distribution.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Summary Result Cards */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-md border border-line bg-canvas/50 p-4">
                    <div className="text-xs font-medium text-muted">Predicted DR Grade</div>
                    <div className="mt-1.5 text-lg font-semibold text-ink">
                      Grade {result.predicted_grade}
                    </div>
                    <div className="mt-1">
                      <GradeBadge grade={result.predicted_grade} label={result.grade_name} />
                    </div>
                  </div>

                  <div className="rounded-md border border-line bg-canvas/50 p-4">
                    <div className="text-xs font-medium text-muted">Model Confidence</div>
                    <div className="mt-1.5 text-lg font-semibold text-ink tabular-nums">
                      {formatConfidence(result.confidence, precision)}
                    </div>
                    <div className="mt-1 text-[11px] text-muted">
                      {result.confidence < threshold
                        ? `Below ${Math.round(threshold * 100)}% review threshold`
                        : 'Top class softmax score'}
                    </div>
                  </div>

                  <div className="rounded-md border border-line bg-canvas/50 p-4">
                    <div className="text-xs font-medium text-muted">Prediction Timestamp</div>
                    <div className="mt-1.5 text-xs font-semibold text-ink tabular-nums">
                      {formatTimestamp(result.created_at, settings.timestampFormat)}
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-muted tabular-nums">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      Inference: {result.inference_time_ms.toFixed(1)} ms
                    </div>
                  </div>
                </div>

                {/* Five-Class Probability Chart */}
                <div className="rounded-md border border-line bg-surface p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
                      Five-Class Probability Breakdown
                    </h4>
                    <span className="text-[11px] text-muted">ResNet-50 Output (APTOS Scale)</span>
                  </div>
                  <ProbabilityChart
                    probabilities={result.probabilities}
                    predictedGrade={result.predicted_grade}
                  />
                </div>

                {/* Preview & Distinction Disclaimer */}
                <div className="flex flex-col gap-3 rounded-md border border-line bg-canvas p-4 sm:flex-row sm:items-center">
                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt={`Analyzed retinal image ${result.filename}`}
                      className="h-16 w-16 shrink-0 rounded border border-line bg-slate-950 object-contain"
                    />
                  )}
                  <div className="flex-1 text-xs leading-relaxed text-muted">
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-ink">
                      <Info className="h-3.5 w-3.5 text-navy" aria-hidden="true" />
                      Model Probability vs. Clinical Certainty
                    </div>
                    The confidence score above is an uncalibrated neural network softmax probability across
                    five classes and must <strong>not</strong> be interpreted as clinical certainty or a
                    standalone medical diagnosis.
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('history')}
                    className="shrink-0 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-navy hover:bg-canvas"
                  >
                    View in History
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
