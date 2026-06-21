// Componente raíz: layout de la app + loop RAF que alimenta la simulación.

import { useEffect } from 'react';
import { useSimulationStore } from './store/useSimulationStore';
import { Controls } from './components/Controls';
import { SpeedControl } from './components/SpeedControl';
import { RestaurantView } from './components/RestaurantView';
import { KpiPanel } from './components/KpiPanel';
import './App.css';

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
    <div className="app">
      <SimulationDriver />
      <header className="app-header">
        <div className="app-title">
          <h1>Simulación de Restaurante</h1>
          <p>
            Simulación de eventos discretos (DES) · Vista de planta 2D ·
            Optimiza tus recursos en tiempo real
          </p>
        </div>
        <SpeedControl />
      </header>
      <main className="app-main">
        <aside className="app-sidebar-left">
          <Controls />
        </aside>
        <section className="app-canvas">
          <RestaurantView />
        </section>
        <aside className="app-sidebar-right">
          <KpiPanel />
        </aside>
      </main>
      <footer className="app-footer">
        <span>
          Modelo: llegada → mesero → cocina → mesa → caja → salida.
          Tiempos de servicio con distribución triangular.
        </span>
      </footer>
    </div>
  );
}