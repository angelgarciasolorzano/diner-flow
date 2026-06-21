// Vista principal: SVG del restaurante con mesas, cocina, cajas y clientes animados.

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { ChefHat, CreditCard } from 'lucide-react';
import { FaUserTie } from 'react-icons/fa';
import { useSimulationStore } from '../store/useSimulationStore';
import { Customer } from './Customer';
import { TableComponent } from './Table';
import { ResourceStation } from './ResourceStation';
import { layout, positionForCustomer, labelForStage } from './layout';
import type { CustomerStage } from '../types';

// Mesero slots: rectángulos (no círculos) para distinguirlos claramente de los clientes.
const MESERO_SLOTS = [
  { x: 184, y: 96, w: 32, h: 32 },
  { x: 220, y: 96, w: 32, h: 32 },
  { x: 256, y: 96, w: 32, h: 32 },
  { x: 292, y: 96, w: 32, h: 32 },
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

  // Etapa del occupant de cada mesa (para el badge sobre la mesa).
  const tableOccupantStage = useMemo(() => {
    const map = new Map<number, CustomerStage>();
    for (const c of snapshot.customers) {
      if (c.tableIndex !== undefined && c.tableIndex < snapshot.numMesas) {
        map.set(c.tableIndex, c.stage);
      }
    }
    return map;
  }, [snapshot.customers, snapshot.numMesas]);

  const stagesPresent = useMemo(() => {
    const set = new Set<string>();
    for (const c of snapshot.customers) set.add(labelForStage(c.stage));
    return Array.from(set);
  }, [snapshot.customers]);

  return (
    <div className="w-full max-w-230 aspect-820/520 overflow-hidden rounded-xl border border-border bg-bg-elev text-text shadow-elev">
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

        {/* Estación de mesero: slots como RECTÁNGULOS (no círculos) para distinguirlos de los clientes */}
        <g>
          <rect
            x={168}
            y={50}
            width={172}
            height={102}
            rx={10}
            ry={10}
            fill="rgba(56, 189, 248, 0.06)"
            stroke="rgba(56, 189, 248, 0.4)"
            strokeWidth={1.5}
          />
          <g transform={`translate(${176}, ${56})`}>
            <FaUserTie size={14} color="rgba(186, 230, 253, 0.95)" />
          </g>
          <text
            x={196}
            y={68}
            fontSize={12}
            fontWeight={600}
            fill="rgba(186, 230, 253, 0.95)"
          >
            Meseros
          </text>
          <text
            x={332}
            y={68}
            fontSize={12}
            textAnchor="end"
            fill="rgba(186, 230, 253, 0.7)"
          >
            {snapshot.resources.mesero.busy}/{snapshot.resources.mesero.capacity}
          </text>
          {MESERO_SLOTS.slice(0, snapshot.resources.mesero.capacity).map((s, i) => {
            const occupied = i < snapshot.resources.mesero.busy;
            const cx = s.x + s.w / 2;
            const cy = s.y + s.h / 2;
            return (
              <g key={i}>
                <motion.g
                  animate={occupied ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                  transition={
                    occupied
                      ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }
                      : { duration: 0.2 }
                  }
                  style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                >
                  <rect
                    x={s.x}
                    y={s.y}
                    width={s.w}
                    height={s.h}
                    rx={5}
                    ry={5}
                    fill={occupied ? '#38bdf8' : 'rgba(56, 189, 248, 0.12)'}
                    stroke={occupied ? '#0ea5e9' : 'rgba(56, 189, 248, 0.5)'}
                    strokeWidth={1.5}
                  />
                  <g transform={`translate(${cx - 9}, ${cy - 9})`}>
                    <FaUserTie
                      size={18}
                      color={occupied ? 'white' : 'rgba(186, 230, 253, 0.55)'}
                    />
                  </g>
                </motion.g>
                {/* Etiqueta M{n} debajo del slot (siempre visible) */}
                <text
                  x={cx}
                  y={s.y + s.h + 14}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={700}
                  fill={
                    occupied
                      ? 'rgba(186, 230, 253, 0.95)'
                      : 'rgba(186, 230, 253, 0.45)'
                  }
                >
                  M{i + 1}
                </text>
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
          Icon={ChefHat}
          iconColor="white"
          headerColor="rgba(254, 215, 170, 0.95)"
          bgFill="rgba(249, 115, 22, 0.06)"
          borderColor="rgba(249, 115, 22, 0.35)"
        />

        {/* Mesas (solo las que existen en el motor) */}
        <g>
          {layout.tables.slice(0, snapshot.numMesas).map((t, i) => {
            const isOccupied = snapshot.tableOccupants[i] !== null;
            const occupantStage = tableOccupantStage.get(i) as CustomerStage | undefined;
            return (
              <TableComponent
                key={i}
                index={i}
                table={t}
                occupied={isOccupied}
                occupantStage={occupantStage}
              />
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
