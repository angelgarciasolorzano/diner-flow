// Panel de KPIs: tarjetas grandes + sparklines.

import { useSimulationStore } from '../store/useSimulationStore';
import { Sparkline } from './Sparkline';

function formatMinutes(min: number): string {
  if (!isFinite(min) || min <= 0) return '—';
  if (min < 60) return `${min.toFixed(1)} min`;
  const h = Math.floor(min / 60);
  const m = Math.floor(min % 60);
  return `${h}h ${m.toString().padStart(2, '0')}m`;
}

function formatClock(min: number): string {
  const totalMin = Math.floor(min);
  const h = Math.floor(totalMin / 60) % 24;
  const m = totalMin % 60;
  const s = Math.floor((min - totalMin) * 60);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

const TONE_VALUE_CLASS: Record<'good' | 'warn' | 'bad' | 'neutral', string> = {
  good: 'text-good',
  warn: 'text-warn',
  bad: 'text-bad',
  neutral: 'text-text-strong',
};

function KpiCard({
  title,
  value,
  hint,
  tone,
}: {
  title: string;
  value: string;
  hint?: string;
  tone?: 'good' | 'warn' | 'bad' | 'neutral';
}) {
  const toneClass = TONE_VALUE_CLASS[tone ?? 'neutral'];
  return (
    <div className="flex flex-col gap-1 rounded-[10px] border border-border bg-bg-elev px-3.5 py-3">
      <span className="text-[11px] uppercase tracking-[0.5px] text-text-muted">
        {title}
      </span>
      <strong
        className={`text-[22px] font-semibold tabular-nums tracking-[-0.4px] ${toneClass}`}
      >
        {value}
      </strong>
      {hint && <span className="text-[11px] text-text-muted">{hint}</span>}
    </div>
  );
}

export function KpiPanel() {
  const snapshot = useSimulationStore((s) => s.snapshot);
  const { kpis, series } = snapshot;

  const rhoAvg = (kpis.utilization.caja + kpis.utilization.cocinero + kpis.utilization.mesero) / 3;
  const throughputPerHour = kpis.customersServed > 0 && kpis.clockMinutes > 0
    ? (kpis.customersServed / kpis.clockMinutes) * 60
    : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2.5">
        <KpiCard
          title="Clientes en sistema (L)"
          value={kpis.customersInSystem.toString()}
          hint={`${kpis.queueLengths.caja} en cola caja · ${kpis.queueLengths.cocinero} en cola cocina`}
        />
        <KpiCard
          title="Tiempo promedio (W)"
          value={formatMinutes(kpis.averageTimeInSystem)}
          hint={`Wq ≈ ${formatMinutes(kpis.averageQueueWait)}`}
          tone={kpis.averageTimeInSystem > 45 ? 'bad' : kpis.averageTimeInSystem > 25 ? 'warn' : 'good'}
        />
        <KpiCard
          title="Atendidos"
          value={kpis.customersServed.toString()}
          hint={`${throughputPerHour.toFixed(1)} clientes/h`}
        />
        <KpiCard
          title="Reloj simulación"
          value={formatClock(kpis.clockMinutes)}
          hint={`ρ promedio ${(rhoAvg * 100).toFixed(0)}%`}
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Sparkline
          label="Cola en cajas"
          data={series}
          dataKey="queueCaja"
          color="#a855f7"
        />
        <Sparkline
          label="Cola en cocina"
          data={series}
          dataKey="queueCocina"
          color="#f97316"
        />
        <Sparkline
          label="ρ cajas"
          data={series}
          dataKey="utilCaja"
          color="#a855f7"
          isUtilization
        />
        <Sparkline
          label="ρ cocina"
          data={series}
          dataKey="utilCocina"
          color="#f97316"
          isUtilization
        />
      </div>
    </div>
  );
}