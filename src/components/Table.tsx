// Una mesa en SVG: cambia de color según esté libre u ocupada.

import { motion } from 'framer-motion';
import type { Table } from './layout';

interface TableProps {
  index: number;
  table: Table;
  occupied: boolean;
}

export function TableComponent({ index, table, occupied }: TableProps) {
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
        rx={8}
        ry={8}
        fill={occupied ? '#3f2a1d' : '#1f3a2a'}
        stroke={occupied ? '#d97706' : '#10b981'}
        strokeWidth={2}
      />
      <text
        x={table.x + table.w / 2}
        y={table.y + table.h / 2 + 4}
        textAnchor="middle"
        fontSize={13}
        fontWeight={600}
        fill={occupied ? '#fde68a' : '#a7f3d0'}
      >
        M{index + 1}
      </text>
    </motion.g>
  );
}