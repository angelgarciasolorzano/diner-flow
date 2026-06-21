// Estación de recurso (cocina o conjunto de cajas).
// Muestra capacidad y puntos por cada unidad ocupada.

import type { ResourceSnapshot } from '../types';

interface ResourceStationProps {
  title: string;
  /** Posición y tamaño del rectángulo principal. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Snapshots de cada slot individual (1 entrada = 1 "cocinero" o "caja"). */
  slots: { x: number; y: number }[];
  snapshot: ResourceSnapshot;
  /** Color de los slots. */
  slotColor: string;
}

export function ResourceStation({
  title,
  x,
  y,
  w,
  h,
  slots,
  snapshot,
  slotColor,
}: ResourceStationProps) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={10}
        ry={10}
        fill="rgba(255,255,255,0.04)"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth={1.5}
      />
      <text
        x={x + 8}
        y={y + 18}
        fontSize={13}
        fontWeight={600}
        fill="currentColor"
        opacity={0.85}
      >
        {title}
      </text>
      <text
        x={x + w - 8}
        y={y + 18}
        fontSize={12}
        textAnchor="end"
        fill="currentColor"
        opacity={0.7}
      >
        {snapshot.busy}/{snapshot.capacity}
      </text>
      {slots.slice(0, snapshot.capacity).map((s, i) => {
        const occupied = i < snapshot.busy;
        return (
          <g key={i}>
            <circle
              cx={s.x}
              cy={s.y}
              r={11}
              fill={occupied ? slotColor : 'rgba(255,255,255,0.08)'}
              stroke={occupied ? slotColor : 'rgba(255,255,255,0.25)'}
              strokeWidth={1.5}
            />
          </g>
        );
      })}
    </g>
  );
}