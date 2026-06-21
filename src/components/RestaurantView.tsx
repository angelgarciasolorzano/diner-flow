// Vista principal: SVG del restaurante con mesas, cocina, cajas y clientes animados.

import { useMemo, type ComponentType } from 'react';
import { ChefHat, CreditCard } from 'lucide-react';
import { FaUserTie } from 'react-icons/fa';
import { useSimulationStore } from '../store/useSimulationStore';
import { Customer } from './Customer';
import { TableComponent } from './Table';
import { ResourceStation } from './ResourceStation';
import { layout, positionForCustomer, labelForStage } from './layout';

// Adapter para que FaUserTie (que usa fill en vez de stroke) encaje
// en la API común de ResourceStation.
const FaUserTieIcon: ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}> = (props) => (
  <FaUserTie size={props.size ?? 14} color={props.color ?? 'white'} />
);

// Posiciones de los slots de mesero dentro de su box (170, 60, 140, 80).
const MESERO_SLOTS = [
  { x: 195, y: 115 },
  { x: 222, y: 115 },
  { x: 249, y: 115 },
  { x: 276, y: 115 },
];

export function RestaurantView() {
  const snapshot = useSimulationStore((s) => s.snapshot);

  // Posiciones de cada cliente en el SVG (memoizadas por snapshot).
  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    for (const c of snapshot.customers) {
      map.set(c.id, positionForCustomer(c, snapshot.resources));
    }
    return map;
  }, [snapshot]);

  const stagesPresent = useMemo(() => {
    const set = new Set<string>();
    for (const c of snapshot.customers) set.add(labelForStage(c.stage));
    return Array.from(set);
  }, [snapshot.customers]);

  return (
    <div className="restaurant-view">
      <svg
        viewBox={`0 0 ${layout.viewBox.w} ${layout.viewBox.h}`}
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Vista de planta del restaurante con clientes, mesas, cocina y cajas"
      >
        <defs>
          <pattern
            id="grid"
            width="40"
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="rgba(255,255,255,0.04)"
              strokeWidth={1}
            />
          </pattern>
          <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(20, 23, 30, 1)" />
            <stop offset="100%" stopColor="rgba(13, 16, 22, 1)" />
          </linearGradient>
          <marker
            id="arrow"
            markerWidth={6}
            markerHeight={6}
            refX={5}
            refY={3}
            orient="auto"
          >
            <path d="M0,0 L6,3 L0,6 z" fill="rgba(255,255,255,0.4)" />
          </marker>
        </defs>

        {/* Fondo */}
        <rect
          x={0}
          y={0}
          width={layout.viewBox.w}
          height={layout.viewBox.h}
          fill="url(#floor)"
        />
        <rect
          x={0}
          y={0}
          width={layout.viewBox.w}
          height={layout.viewBox.h}
          fill="url(#grid)"
        />

        {/* Etiqueta ENTRADA */}
        <text x={40} y={150} fontSize={12} fill="rgba(255,255,255,0.55)">
          ENTRADA
        </text>
        <line
          x1={50}
          y1={158}
          x2={50}
          y2={168}
          stroke="rgba(255,255,255,0.4)"
          strokeWidth={1.5}
          markerEnd="url(#arrow)"
        />

        {/* Estación de mesero */}
        <ResourceStation
          title="Mesero"
          x={170}
          y={60}
          w={140}
          h={80}
          slots={MESERO_SLOTS.map((s) => ({ x: s.x, y: s.y }))}
          snapshot={snapshot.resources.mesero}
          slotColor="#38bdf8"
          Icon={FaUserTieIcon}
          iconColor="white"
          headerColor="rgba(186, 230, 253, 0.95)"
          bgFill="rgba(56, 189, 248, 0.06)"
          borderColor="rgba(56, 189, 248, 0.35)"
        />

        {/* Cocina */}
        <ResourceStation
          title="Cocina"
          x={layout.kitchen.x}
          y={layout.kitchen.y}
          w={layout.kitchen.w}
          h={layout.kitchen.h}
          slots={layout.cookSlots}
          snapshot={snapshot.resources.cocinero}
          slotColor="#f97316"
          Icon={ChefHat}
          iconColor="white"
          headerColor="rgba(254, 215, 170, 0.95)"
          bgFill="rgba(249, 115, 22, 0.06)"
          borderColor="rgba(249, 115, 22, 0.35)"
        />

        {/* Mesas */}
        <g>
          {layout.tables.map((t, i) => {
            const isOccupied = i < snapshot.resources.mesa.busy;
            return (
              <TableComponent key={i} index={i} table={t} occupied={isOccupied} />
            );
          })}
        </g>

        {/* Cajas */}
        <ResourceStation
          title="Cajas"
          x={60}
          y={400}
          w={460}
          h={70}
          slots={layout.cashierSlots}
          snapshot={snapshot.resources.caja}
          slotColor="#a855f7"
          Icon={CreditCard}
          iconColor="white"
          headerColor="rgba(233, 213, 255, 0.95)"
          bgFill="rgba(168, 85, 247, 0.06)"
          borderColor="rgba(168, 85, 247, 0.35)"
        />

        {/* Salida */}
        <text x={760} y={395} fontSize={12} fill="rgba(255,255,255,0.55)">
          SALIDA →
        </text>

        {/* Clientes */}
        <g>
          {snapshot.customers.map((c) => {
            const pos = positions.get(c.id);
            if (!pos) return null;
            return <Customer key={c.id} customer={c} x={pos.x} y={pos.y} />;
          })}
        </g>

        {/* Leyenda inferior */}
        <Legend stages={stagesPresent} />
      </svg>
    </div>
  );
}

function Legend({ stages }: { stages: string[] }) {
  const items: { label: string; color: string }[] = [
    { label: 'Esperando', color: '#f59e0b' },
    { label: 'En servicio', color: '#3b82f6' },
    { label: 'Comiendo', color: '#10b981' },
  ];
  return (
    <g transform={`translate(20, ${layout.viewBox.h - 12})`}>
      {items.map((it, i) => (
        <g key={it.label} transform={`translate(${i * 120}, 0)`}>
          <circle cx={6} cy={-3} r={5} fill={it.color} />
          <text x={16} y={1} fontSize={11} fill="rgba(255,255,255,0.7)">
            {it.label}
          </text>
        </g>
      ))}
      <text x={380} y={1} fontSize={10} fill="rgba(255,255,255,0.4)">
        {stages.length > 0
          ? `Etapas activas: ${stages.slice(0, 3).join(' · ')}${stages.length > 3 ? '…' : ''}`
          : 'Esperando primer cliente…'}
      </text>
    </g>
  );
}
