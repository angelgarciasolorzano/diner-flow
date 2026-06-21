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
    <div className="speed-control">
      <button
        type="button"
        className="btn btn-primary"
        onClick={toggle}
        aria-label={isPlaying ? 'Pausar simulación' : 'Reanudar simulación'}
      >
        {isPlaying ? '❚❚ Pausa' : '▶ Reanudar'}
      </button>
      <button
        type="button"
        className="btn"
        onClick={reset}
        aria-label="Reiniciar simulación"
      >
        ↻ Reiniciar
      </button>
      <div className="speed-buttons" role="group" aria-label="Velocidad de simulación">
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            className={`btn btn-speed ${speed === s ? 'active' : ''}`}
            onClick={() => setSpeed(s)}
            aria-pressed={speed === s}
          >
            {s}x
          </button>
        ))}
      </div>
    </div>
  );
}
