// Panel de controles: sliders para recursos y tasa de llegada.

import { useSimulationStore } from '../store/useSimulationStore';

interface SliderRowProps {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (n: number) => void;
  unit?: string;
}

function SliderRow({ label, min, max, step = 1, value, onChange, unit }: SliderRowProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between text-[13px]">
        <span>{label}</span>
        <strong className="text-[14px] text-text-strong tabular-nums">
          {value}
          {unit ?? ''}
        </strong>
      </div>
      <input
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function Controls() {
  const params = useSimulationStore((s) => s.params);
  const setCapacity = useSimulationStore((s) => s.setCapacity);
  const setArrivalRate = useSimulationStore((s) => s.setArrivalRate);

  return (
    <div className="flex flex-col gap-3.5 rounded-xl border border-border bg-bg-elev p-4.5">
      <h3 className="mb-1 text-[13px] uppercase tracking-[0.6px] text-text-muted">
        Parámetros
      </h3>
      <SliderRow
        label="Mesas"
        min={2}
        max={8}
        value={params.numMesas}
        onChange={(n) => setCapacity('mesa', n)}
      />
      <SliderRow
        label="Meseros"
        min={1}
        max={4}
        value={params.numMeseros}
        onChange={(n) => setCapacity('mesero', n)}
      />
      <SliderRow
        label="Cocineros"
        min={1}
        max={3}
        value={params.numCocineros}
        onChange={(n) => setCapacity('cocinero', n)}
      />
      <SliderRow
        label="Cajas"
        min={1}
        max={4}
        value={params.numCajas}
        onChange={(n) => setCapacity('caja', n)}
      />
      <SliderRow
        label="Tasa de llegada λ"
        min={2}
        max={10}
        value={params.arrivalRatePerHour}
        onChange={setArrivalRate}
        unit=" /h"
      />
    </div>
  );
}