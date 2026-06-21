// Un cliente en SVG: círculo coloreado por etapa con un ícono User de lucide-react
// adentro y etiqueta abreviada debajo, animado con framer-motion.

import { motion } from 'framer-motion';
import { User } from 'lucide-react';
import type { Customer as CustomerModel } from '../types';
import { abbrevForStage, colorForStage } from './layout';

interface CustomerProps {
  customer: CustomerModel;
  x: number;
  y: number;
}

export function Customer({ customer, x, y }: CustomerProps) {
  const color = colorForStage(customer.stage);
  const label = abbrevForStage(customer.stage);
  return (
    <motion.g
      initial={false}
      animate={{ x, y }}
      transition={{ type: 'spring', stiffness: 80, damping: 18 }}
    >
      <circle
        r={12}
        fill={color}
        stroke="rgba(0,0,0,0.5)"
        strokeWidth={1.2}
      />
      {/* Ícono de persona dentro del círculo del cliente */}
      <g transform="translate(-7, -7)">
        <User size={14} color="white" strokeWidth={2.5} />
      </g>
      <text
        x={0}
        y={28}
        textAnchor="middle"
        fontSize={9}
        fontWeight={600}
        fill="rgba(255,255,255,0.85)"
        style={{ pointerEvents: 'none' }}
      >
        {label}
      </text>
    </motion.g>
  );
}