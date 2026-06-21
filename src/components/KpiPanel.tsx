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
  return (
    <div className={`kpi-card tone-${tone ?? 'neutral'}`}>
      <span className="kpi-title">{title}</span>
      <strong className="kpi-value">{value}</strong>
      {hint && <span className="kpi-hint">{hint}</span>}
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
    <div className="kpi-panel">
      <div className="kpi-cards">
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

      <div className="kpi-charts">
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
