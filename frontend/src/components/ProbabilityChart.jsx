import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSettings } from '../context/SettingsContext';
import { getGradeMeta } from '../utils/formatters';

export default function ProbabilityChart({ probabilities = [], predictedGrade }) {
  const { settings } = useSettings();
  const precision = settings.probabilityPrecision ?? 1;

  const data = probabilities.map((item) => {
    const pct = Number((item.probability * 100).toFixed(precision));
    const meta = getGradeMeta(item.grade);
    return {
      grade: item.grade,
      label: item.label,
      pct,
      formatted: `${pct.toFixed(precision)}%`,
      isPredicted: item.grade === predictedGrade,
      color: item.grade === predictedGrade ? meta.color : '#94A3B8',
    };
  });

  return (
    <div className="space-y-3">
      <div className="h-56 w-full" aria-label="Five-class DR probability horizontal bar chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 56, left: 10, bottom: 4 }}
            barCategoryGap={8}
          >
            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" horizontal={false} />
            <XAxis
              type="number"
              domain={[0, 100]}
              tickFormatter={(v) => `${v}%`}
              tick={{ fill: '#718096', fontSize: 11 }}
              axisLine={{ stroke: '#E2E8F0' }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={118}
              tick={{ fill: '#182B3A', fontSize: 12, fontWeight: 500 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: '#F4F7FA' }}
              formatter={(value) => [`${Number(value).toFixed(precision)}%`, 'Model Probability']}
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#E2E8F0',
                borderRadius: '6px',
                fontSize: '12px',
                color: '#182B3A',
              }}
            />
            <Bar dataKey="pct" radius={[0, 4, 4, 0]} maxBarSize={24}>
              {data.map((entry) => (
                <Cell key={`cell-${entry.grade}`} fill={entry.color} />
              ))}
              <LabelList
                dataKey="formatted"
                position="right"
                style={{ fill: '#182B3A', fontSize: 11, fontWeight: 600 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 gap-1.5 border-t border-line pt-3 sm:grid-cols-5">
        {data.map((item) => (
          <div
            key={item.grade}
            className={`rounded border px-2.5 py-2 ${
              item.isPredicted
                ? 'border-teal/40 bg-teal-soft/60'
                : 'border-line bg-canvas/60'
            }`}
          >
            <div className="text-[11px] font-medium text-muted">Grade {item.grade}</div>
            <div className="truncate text-xs font-medium text-ink" title={item.label}>
              {item.label}
            </div>
            <div className="mt-0.5 text-sm font-semibold text-ink tabular-nums">
              {item.formatted}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
