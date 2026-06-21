// Un cliente en SVG: círculo coloreado por etapa con un ícono User de lucide-react
// adentro y etiqueta abreviada debajo, animado con framer-motion.
// Cuando está en 'ordering' (pidiendo al mesero) muestra un ClipboardList encima.

import { motion } from 'framer-motion';
import { ClipboardList, User } from 'lucide-react';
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
  const isOrdering = customer.stage === 'ordering';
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
      {/* Overlay ClipboardList cuando el cliente está pidiendo su orden.
          Posicionado en el cuadrante superior-izquierdo del cliente para no
          chocar con el texto OCUPADA (esquina sup-der de la mesa). */}
      {isOrdering && (
        <g transform="translate(-9, -8)">
          <rect
            x={-7}
            y={-7}
            width={14}
            height={14}
            rx={3}
            ry={3}
            fill="white"
            stroke="rgba(0,0,0,0.6)"
            strokeWidth={0.8}
          />
          <g transform="translate(-5, -5)">
            <ClipboardList size={10} color="#1f2937" strokeWidth={2.5} />
          </g>
        </g>
      )}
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