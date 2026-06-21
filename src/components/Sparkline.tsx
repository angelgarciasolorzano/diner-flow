// Mini gráfico de serie temporal con Recharts.

import {
  ResponsiveContainer,
  LineChart,
  Line,
  YAxis,
  XAxis,
  Tooltip,
} from 'recharts';
import type { TimeSeriesPoint } from '../types';

interface SparklineProps {
  data: TimeSeriesPoint[];
  dataKey: keyof TimeSeriesPoint;
  color: string;
  label: string;
  /** Si es utilización (0..1) o cuenta (≥0). Afecta el dominio. */
  isUtilization?: boolean;
}

export function Sparkline({ data, dataKey, color, label, isUtilization }: SparklineProps) {
  // Recortamos la serie a los últimos N puntos para que sea fluida.
  const trimmed = data.slice(-120);
  return (
    <div className="sparkline">
      <div className="sparkline-header">
        <span className="sparkline-label">{label}</span>
      </div>
      <div className="sparkline-chart">
        <ResponsiveContainer width="100%" height={56}>
          <LineChart data={trimmed} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
            <XAxis dataKey="t" hide />
            <YAxis
              hide
              domain={isUtilization ? [0, 1] : [0, 'auto']}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                background: 'rgba(20, 23, 30, 0.95)',
                border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: 6,
                fontSize: 12,
                color: '#e5e7eb',
              }}
              labelFormatter={(t) => `t = ${Number(t).toFixed(1)} min`}
              formatter={(v) => {
                const num = typeof v === 'number' ? v : Number(v);
                if (!Number.isFinite(num)) return '';
                return isUtilization ? `${(num * 100).toFixed(0)}%` : num.toFixed(0);
              }}
            />
            <Line
              type="monotone"
              dataKey={dataKey}
              stroke={color}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
