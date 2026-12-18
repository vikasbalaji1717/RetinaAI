import React from 'react';
import { getGradeMeta } from '../utils/formatters';

export default function GradeBadge({ grade, label, showGradePrefix = true, size = 'sm' }) {
  const meta = getGradeMeta(grade);
  const displayLabel = label || meta.label;
  const sizeClass = size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-medium whitespace-nowrap ${sizeClass} ${meta.badgeClass}`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={{ backgroundColor: meta.color }}
        aria-hidden="true"
      />
      <span>{showGradePrefix ? `Grade ${grade}: ${displayLabel}` : displayLabel}</span>
    </span>
  );
}
