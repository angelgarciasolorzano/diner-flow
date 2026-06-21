// Vista principal: SVG del restaurante con mesas, cocina, cajas y clientes animados.

import { useMemo } from 'react';
import { useSimulationStore } from '../store/useSimulationStore';
import { Customer } from './Customer';
import { TableComponent } from './Table';
import { ResourceStation } from './ResourceStation';
import { layout, positionForCustomer, labelForStage } from './layout';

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
        <g>
          <rect
            x={170}
            y={60}
            width={130}
            height={80}
            rx={10}
            ry={10}
            fill="rgba(56, 189, 248, 0.06)"
            stroke="rgba(56, 189, 248, 0.35)"
            strokeWidth={1.5}
          />
          <text x={180} y={78} fontSize={12} fontWeight={600} fill="rgba(186, 230, 253, 0.95)">
            Mesero
          </text>
          <text
            x={295}
            y={78}
            fontSize={12}
            textAnchor="end"
            fill="rgba(186, 230, 253, 0.7)"
          >
            {snapshot.resources.mesero.busy}/{snapshot.resources.mesero.capacity}
          </text>
          {/* Slots de meseros (hasta 4) con un ícono de persona dentro */}
          {[0, 1, 2, 3].slice(0, snapshot.resources.mesero.capacity).map((i) => {
            const occupied = i < snapshot.resources.mesero.busy;
            return (
              <g key={i}>
                <circle
                  cx={195 + i * 24}
                  cy={115}
                  r={9}
                  fill={occupied ? '#38bdf8' : 'rgba(56, 189, 248, 0.10)'}
                  stroke={occupied ? '#38bdf8' : 'rgba(56, 189, 248, 0.45)'}
                  strokeWidth={1.5}
                />
                {/* Cabeza del mesero */}
                <circle cx={195 + i * 24} cy={113} r={2.4} fill="rgba(255,255,255,0.9)" />
                {/* Cuerpo */}
                <path
                  d={`M ${195 + i * 24 - 4} 119 Q ${195 + i * 24} 115 ${195 + i * 24 + 4} 119`}
                  stroke="rgba(255,255,255,0.9)"
                  strokeWidth={1.3}
                  fill="none"
                  strokeLinecap="round"
                />
              </g>
            );
          })}
        </g>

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
        <g>
          <rect
            x={60}
            y={400}
            width={460}
            height={70}
            rx={10}
            ry={10}
            fill="rgba(255,255,255,0.04)"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth={1.5}
          />
          <text x={70} y={418} fontSize={12} fontWeight={600} fill="currentColor" opacity={0.85}>
            Cajas
          </text>
          <text
            x={515}
            y={418}
            fontSize={12}
            textAnchor="end"
            fill="currentColor"
            opacity={0.7}
          >
            {snapshot.resources.caja.busy}/{snapshot.resources.caja.capacity}
          </text>
          {layout.cashierSlots
            .slice(0, snapshot.resources.caja.capacity)
            .map((s, i) => {
              const occupied = i < snapshot.resources.caja.busy;
              return (
                <g key={i}>
                  <circle
                    cx={s.x}
                    cy={s.y}
                    r={11}
                    fill={occupied ? '#a855f7' : 'rgba(255,255,255,0.08)'}
                    stroke={occupied ? '#a855f7' : 'rgba(255,255,255,0.25)'}
                    strokeWidth={1.5}
                  />
                </g>
              );
            })}
        </g>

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
