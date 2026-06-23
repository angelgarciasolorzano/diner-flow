// Una mesa en SVG: muestra LIBRE / OCUPADA con íconos y colores distintos.
// Cuando está ocupada, muestra además un badge según la etapa en la que
// está el cliente sentado (esperando mesero, esperando comida, comiendo).

import { motion } from 'framer-motion';
import { Bell, CheckCircle2, Coffee, Soup } from 'lucide-react';
import type { CustomerStage } from '../types';
import type { Table } from './layout';

interface TableProps {
  index: number;
  table: Table;
  occupied: boolean;
  occupantStage?: CustomerStage;
}

interface Badge {
  Icon: typeof Bell;
  label: string;
  color: string;
  pulse: boolean;
}

/** Mapea la etapa del occupant a un badge que se muestra sobre la mesa. */
function badgeFor(stage: CustomerStage | undefined): Badge | null {
  switch (stage) {
    case 'waiting_waiter':
      return { Icon: Bell, label: 'PIDE', color: '#fde68a', pulse: true };
    case 'waiting_food':
    case 'cooking':
      return { Icon: Soup, label: 'ESP·COMIDA', color: '#fed7aa', pulse: true };
    case 'ordering':
    case 'eating':
      return null; // ya hay cliente encima con su ClipboardList / círculo verde
    default:
      return null;
  }
}

export function TableComponent({ index, table, occupied, occupantStage }: TableProps) {
  const fill = occupied ? '#3a2418' : '#16261d';
  const border = occupied ? '#d97706' : '#10b981';
  const textColor = occupied ? '#fde68a' : '#a7f3d0';
  const status = occupied ? 'OCUPADA' : 'LIBRE';
  const badge = occupied ? badgeFor(occupantStage) : null;

  return (
    <motion.g
      animate={{ scale: occupied ? 1 : 1 }}
      transition={{ duration: 0.2 }}
    >
      <rect
        x={table.x}
        y={table.y}
        width={table.w}
        height={table.h}
        rx={10}
        ry={10}
        fill={fill}
        stroke={border}
        strokeWidth={2}
      />
      {/* Ícono grande: taza de café si está ocupada (alguien come/be ahí), check si libre */}
      <g transform={`translate(${table.x + 8}, ${table.y + 8})`}>
        {occupied ? (
          <Coffee size={16} color="#fde68a" strokeWidth={2.2} />
        ) : (
          <CheckCircle2 size={16} color="#6ee7b7" strokeWidth={2.2} />
        )}
      </g>
      {/* Etiqueta M{n} (esquina inferior izquierda, fuera del centro donde se sienta el cliente y
          del label "PIDE"/"COME" que va justo debajo del cliente) */}
      <text
        x={table.x + 8}
        y={table.y + table.h - 8}
        textAnchor="start"
        fontSize={14}
        fontWeight={700}
        fill={textColor}
      >
        M{index + 1}
      </text>
      {/* Etiqueta de estado (LIBRE / OCUPADA), esquina superior derecha */}
      <text
        x={table.x + table.w - 8}
        y={table.y + 18}
        textAnchor="end"
        fontSize={9}
        fontWeight={600}
        fill={textColor}
        opacity={0.85}
      >
        {status}
      </text>
      {/* Badge de etapa del occupant (solo si aplica) — flotando ARRIBA de la mesa */}
      {badge && (
        <g transform={`translate(${table.x + table.w / 2}, ${table.y - 20})`}>
          <motion.g
            animate={badge.pulse ? { y: [0, -3, 0] } : { y: 0 }}
            transition={
              badge.pulse
                ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.2 }
            }
          >
            {/* Pill de fondo */}
            <rect
              x={-38}
              y={-11}
              width={76}
              height={18}
              rx={9}
              ry={9}
              fill="rgba(15, 18, 25, 0.92)"
              stroke={badge.color}
              strokeWidth={1.2}
            />
            {/* Ícono */}
            <g transform="translate(-30, -6)">
              <badge.Icon size={12} color={badge.color} strokeWidth={2.4} />
            </g>
            {/* Texto */}
            <text
              x={4}
              y={3}
              textAnchor="middle"
              fontSize={9}
              fontWeight={700}
              fill={badge.color}
              letterSpacing={0.3}
            >
              {badge.label}
            </text>
          </motion.g>
        </g>
      )}
    </motion.g>
  );
}