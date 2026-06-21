// Estación de recurso (cocina o conjunto de cajas).
// Muestra capacidad y un ícono por cada unidad ocupada.

import type { ComponentType } from 'react';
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
  /** Ícono a renderizar dentro de cada slot (componente lucide/react-icons). */
  Icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  /** Color del ícono (típicamente blanco o un tono claro). */
  iconColor?: string;
  /** Color del header (texto + ícono del título). */
  headerColor?: string;
  /** Tono del fondo del box. */
  bgFill?: string;
  /** Color del borde. */
  borderColor?: string;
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
  Icon,
  iconColor = 'white',
  headerColor = 'rgba(255,255,255,0.9)',
  bgFill = 'rgba(255,255,255,0.04)',
  borderColor = 'rgba(255,255,255,0.18)',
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
        fill={bgFill}
        stroke={borderColor}
        strokeWidth={1.5}
      />
      {/* Ícono del header */}
      <g transform={`translate(${x + 8}, ${y + 6})`}>
        <Icon size={14} color={headerColor} strokeWidth={2.2} />
      </g>
      <text
        x={x + 28}
        y={y + 18}
        fontSize={12}
        fontWeight={600}
        fill={headerColor}
      >
        {title}
      </text>
      <text
        x={x + w - 8}
        y={y + 18}
        fontSize={12}
        textAnchor="end"
        fill={headerColor}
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
              r={12}
              fill={occupied ? slotColor : 'rgba(255,255,255,0.06)'}
              stroke={occupied ? slotColor : 'rgba(255,255,255,0.25)'}
              strokeWidth={1.5}
              opacity={occupied ? 1 : 0.7}
            />
            <g transform={`translate(${s.x - 7}, ${s.y - 7})`}>
              <Icon size={14} color={occupied ? iconColor : 'rgba(255,255,255,0.4)'} strokeWidth={2.2} />
            </g>
          </g>
        );
      })}
    </g>
  );
}