export const GRADE_META = [
  {
    grade: 0,
    label: 'No DR',
    shortLabel: 'Grade 0',
    color: '#16845B',
    badgeClass: 'bg-emerald-50 text-[#16845B] border-emerald-200',
  },
  {
    grade: 1,
    label: 'Mild',
    shortLabel: 'Grade 1',
    color: '#187F83',
    badgeClass: 'bg-teal-soft text-teal border-teal/25',
  },
  {
    grade: 2,
    label: 'Moderate',
    shortLabel: 'Grade 2',
    color: '#C58A2A',
    badgeClass: 'bg-amber-50 text-[#9A691B] border-amber-200',
  },
  {
    grade: 3,
    label: 'Severe',
    shortLabel: 'Grade 3',
    color: '#C05621',
    badgeClass: 'bg-orange-50 text-[#9C4221] border-orange-200',
  },
  {
    grade: 4,
    label: 'Proliferative DR',
    shortLabel: 'Grade 4',
    color: '#B83232',
    badgeClass: 'bg-red-50 text-[#9B2C2C] border-red-200',
  },
];

export function getGradeMeta(grade) {
  return GRADE_META[grade] || GRADE_META[0];
}

export function formatConfidence(value, decimals = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return `${(Number(value) * 100).toFixed(decimals)}%`;
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTimestamp(isoString, mode = 'local') {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  if (mode === 'utc') {
    return date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  }

  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}
