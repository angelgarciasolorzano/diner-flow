// Un cliente en SVG: círculo coloreado por etapa con etiqueta, animado con framer-motion.

import { motion } from 'framer-motion';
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
        r={11}
        fill={color}
        stroke="rgba(0,0,0,0.45)"
        strokeWidth={1.2}
      />
      <circle r={3.5} fill="rgba(255,255,255,0.85)" />
      <text
        x={0}
        y={26}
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