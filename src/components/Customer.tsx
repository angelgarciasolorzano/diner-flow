// Un cliente en SVG: círculo coloreado por etapa, animado con framer-motion.

import { motion } from 'framer-motion';
import type { Customer as CustomerModel } from '../types';
import { colorForStage } from './layout';

interface CustomerProps {
  customer: CustomerModel;
  x: number;
  y: number;
}

export function Customer({ customer, x, y }: CustomerProps) {
  const color = colorForStage(customer.stage);
  return (
    <motion.g
      initial={false}
      animate={{ x, y }}
      transition={{ type: 'spring', stiffness: 80, damping: 18 }}
    >
      <circle
        r={9}
        fill={color}
        stroke="rgba(0,0,0,0.35)"
        strokeWidth={1}
      />
      <circle r={3} fill="rgba(255,255,255,0.7)" />
    </motion.g>
  );
}