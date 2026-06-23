// Componente raíz: layout de la app + loop RAF que alimenta la simulación.

import { useEffect } from 'react';
import { useSimulationStore } from './store/useSimulationStore';
import { Controls } from './components/Controls';
import { SpeedControl } from './components/SpeedControl';
import { RestaurantView } from './components/RestaurantView';
import { KpiPanel } from './components/KpiPanel';

function SimulationDriver() {
  const tick = useSimulationStore((s) => s.tick);
  useEffect(() => {
    let rafId = 0;
    const loop = (t: number) => {
      tick(t);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [tick]);
  return null;
}

export default function App() {
  return (
    <div className="grid grid-rows-[auto_1fr_auto] min-h-svh w-full">
      <SimulationDriver />
      <header className="flex items-center justify-between gap-6 border-b border-border bg-gradient-to-b from-bg-elev to-bg px-7 py-4.5">
        <div>
          <h1 className="text-[22px] tracking-[-0.3px]">Simulación de Restaurante</h1>
          <p className="mt-1 text-text-muted text-[13px]">
            Simulación de eventos discretos (DES) · Vista de planta 2D ·
            Optimiza tus recursos en tiempo real
          </p>
        </div>
        <SpeedControl />
      </header>
      <main className="grid grid-cols-[280px_1fr_360px] max-[1100px]:grid-cols-1 gap-5 px-7 py-5">
        <aside className="flex flex-col gap-4">
          <Controls />
        </aside>
        <section className="flex items-stretch justify-center">
          <RestaurantView />
        </section>
        <aside className="flex flex-col gap-4">
          <KpiPanel />
        </aside>
      </main>
      <footer className="border-t border-border px-7 py-3 text-center text-text-muted text-xs">
        <span>
          Modelo: llegada → mesero → cocina → mesa → caja → salida.
          Tiempos de servicio con distribución triangular.
        </span>
      </footer>
    </div>
  );
}