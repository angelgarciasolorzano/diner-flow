// Una mesa en SVG: muestra LIBRE / OCUPADA con íconos y colores distintos.

import { motion } from 'framer-motion';
import { CheckCircle2, Coffee } from 'lucide-react';
import type { Table } from './layout';

interface TableProps {
  index: number;
  table: Table;
  occupied: boolean;
}

export function TableComponent({ index, table, occupied }: TableProps) {
  const fill = occupied ? '#3a2418' : '#16261d';
  const border = occupied ? '#d97706' : '#10b981';
  const textColor = occupied ? '#fde68a' : '#a7f3d0';
  const status = occupied ? 'OCUPADA' : 'LIBRE';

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
      {/* Etiqueta M{n} */}
      <text
        x={table.x + table.w / 2}
        y={table.y + table.h / 2 + 4}
        textAnchor="middle"
        fontSize={14}
        fontWeight={700}
        fill={textColor}
      >
        M{index + 1}
      </text>
      {/* Etiqueta de estado (LIBRE / OCUPADA) */}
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
    </motion.g>
  );
}