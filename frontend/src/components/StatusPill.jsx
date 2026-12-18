import React from 'react';

const VARIANTS = {
  success: 'bg-emerald-50 text-[#16845B] border-emerald-200',
  warning: 'bg-amber-50 text-[#9A691B] border-amber-200',
  error: 'bg-red-50 text-[#9B2C2C] border-red-200',
  neutral: 'bg-slate-100 text-muted border-line',
};

const DOT_COLORS = {
  success: '#16845B',
  warning: '#C58A2A',
  error: '#B83232',
  neutral: '#718096',
};

export default function StatusPill({ variant = 'neutral', label }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium ${
        VARIANTS[variant] || VARIANTS.neutral
      }`}
    >
      <span
        className="h-2 w-2 rounded-full shrink-0"
        style={{ backgroundColor: DOT_COLORS[variant] || DOT_COLORS.neutral }}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}
