import { create } from 'zustand';
import { Simulation } from '../simulation';
import { defaultParams } from '../simulation/presets';
import type {
  Customer,
  Kpis,
  ResourceKind,
  ResourceSnapshot,
  SimulationParams,
  TimeSeriesPoint,
} from '../types';

export type SpeedOption = 1 | 5 | 20 | 60;

export interface Snapshot {
  clock: number;
  customers: Customer[];
  resources: Record<ResourceKind, ResourceSnapshot>;
  kpis: Kpis;
  series: TimeSeriesPoint[];
  tableOccupants: (string | null)[];
  numMesas: number;
}

interface State {
  params: SimulationParams;
  isPlaying: boolean;
  speed: SpeedOption;
  snapshot: Snapshot;
  sim: Simulation;
  _lastTickWallMs: number;
  _lastSampleSimMin: number;
}

interface Actions {
  play: () => void;
  pause: () => void;
  toggle: () => void;
  reset: () => void;
  setSpeed: (s: SpeedOption) => void;
  setArrivalRate: (perHour: number) => void;
  setCapacity: (kind: ResourceKind, n: number) => void;
  tick: (wallMs: number) => void;
}

const initialParams = { ...defaultParams };

function makeInitialSnapshot(sim: Simulation): Snapshot {
  return sim.snapshot();
}

export const useSimulationStore = create<State & Actions>((set, get) => {
  const sim = new Simulation(initialParams);
  return {
    params: initialParams,
    isPlaying: true,
    speed: 20,
    snapshot: makeInitialSnapshot(sim),
    sim,
    _lastTickWallMs: 0,
    _lastSampleSimMin: 0,

    play: () => set({ isPlaying: true }),
    pause: () => set({ isPlaying: false }),
    toggle: () => set((s) => ({ isPlaying: !s.isPlaying })),

    reset: () => {
      const { sim, params } = get();
      sim.params.arrivalRatePerHour = params.arrivalRatePerHour;
      sim.reset();
      sim.setCapacity('mesero', params.numMeseros);
      sim.setCapacity('cocinero', params.numCocineros);
      sim.setCapacity('mesa', params.numMesas);
      sim.setCapacity('caja', params.numCajas);
      set({
        snapshot: sim.snapshot(),
        _lastTickWallMs: 0,
        _lastSampleSimMin: 0,
      });
    },

    setSpeed: (s) => set({ speed: s }),
    setArrivalRate: (perHour) => {
      const { sim, params } = get();
      const clamped = Math.max(1, Math.min(10, perHour));
      sim.params.arrivalRatePerHour = clamped;
      set({ params: { ...params, arrivalRatePerHour: clamped } });
    },
    setCapacity: (kind, n) => {
      const { sim, params } = get();
      const clamped = Math.max(0, Math.min(20, Math.floor(n)));
      sim.setCapacity(kind, clamped);
      const next = { ...params };
      if (kind === 'mesero') next.numMeseros = clamped;
      if (kind === 'cocinero') next.numCocineros = clamped;
      if (kind === 'mesa') next.numMesas = clamped;
      if (kind === 'caja') next.numCajas = clamped;
      set({ params: next, snapshot: sim.snapshot() });
    },

    tick: (wallMs) => {
      const state = get();
      if (!state.isPlaying) return;
      const { sim, speed, _lastTickWallMs, _lastSampleSimMin } = state;

      if (_lastTickWallMs === 0) {
        set({ _lastTickWallMs: wallMs });
        return;
      }
      const dtWallSec = (wallMs - _lastTickWallMs) / 1000;
      const dtSimMin = (dtWallSec * speed) / 60;

      const target = sim.clock + dtSimMin;
      sim.runUntil(target);

      let nextSample = _lastSampleSimMin;
      if (sim.clock - _lastSampleSimMin > 0.5) {
        sim.sampleSeries();
        nextSample = sim.clock;
      }

      set({
        snapshot: sim.snapshot(),
        _lastTickWallMs: wallMs,
        _lastSampleSimMin: nextSample,
      });
    },
  };
});
