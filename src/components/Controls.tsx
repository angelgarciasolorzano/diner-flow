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
    <div className="slider-row">
      <div className="slider-label">
        <span>{label}</span>
        <strong>
          {value}
          {unit ?? ''}
        </strong>
      </div>
      <input
        type="range"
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
    <div className="controls-panel">
      <h3>Parámetros</h3>
      <SliderRow
        label="Mesas"
        min={2}
        max={16}
        value={params.numMesas}
        onChange={(n) => setCapacity('mesa', n)}
      />
      <SliderRow
        label="Meseros"
        min={1}
        max={6}
        value={params.numMeseros}
        onChange={(n) => setCapacity('mesero', n)}
      />
      <SliderRow
        label="Cocineros"
        min={1}
        max={6}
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
        min={5}
        max={60}
        value={params.arrivalRatePerHour}
        onChange={setArrivalRate}
        unit=" /h"
      />
    </div>
  );
}
