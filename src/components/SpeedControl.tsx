// Controles de tiempo: play/pausa, selector de velocidad, reset.

import { useSimulationStore, type SpeedOption } from '../store/useSimulationStore';

const SPEEDS: SpeedOption[] = [1, 5, 20, 60];

export function SpeedControl() {
  const isPlaying = useSimulationStore((s) => s.isPlaying);
  const speed = useSimulationStore((s) => s.speed);
  const toggle = useSimulationStore((s) => s.toggle);
  const setSpeed = useSimulationStore((s) => s.setSpeed);
  const reset = useSimulationStore((s) => s.reset);

  return (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        onClick={toggle}
        aria-label={isPlaying ? 'Pausar simulación' : 'Reanudar simulación'}
        className="rounded-lg border border-accent bg-accent-bg px-3.5 py-2 text-[13px] font-medium text-accent transition hover:bg-accent/20 active:translate-y-px"
      >
        {isPlaying ? '❚❚ Pausa' : '▶ Reanudar'}
      </button>
      <button
        type="button"
        onClick={reset}
        aria-label="Reiniciar simulación"
        className="rounded-lg border border-border-strong bg-bg-elev px-3.5 py-2 text-[13px] font-medium text-text-strong transition hover:bg-bg-elev-2 active:translate-y-px"
      >
        ↻ Reiniciar
      </button>
      <div
        role="group"
        aria-label="Velocidad de simulación"
        className="flex gap-1 rounded-lg border border-border bg-bg-elev p-0.75"
      >
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSpeed(s)}
            aria-pressed={speed === s}
            className="rounded-md border-0 bg-transparent px-2.5 py-1.25 text-xs font-semibold text-text-muted tabular-nums hover:bg-bg-elev-2 hover:text-text-strong aria-pressed:bg-accent-bg aria-pressed:text-accent"
          >
            {s}x
          </button>
        ))}
      </div>
    </div>
  );
}