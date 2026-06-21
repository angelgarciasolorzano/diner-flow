// Layout del restaurante (coordenadas SVG).
// Centralizamos las posiciones aquí para que cambiar la distribución sea fácil.

import type { Customer, ResourceKind, ResourceSnapshot } from '../types';

export interface RestaurantLayout {
  entrance: { x: number; y: number };
  meseroStation: { x: number; y: number };
  kitchen: { x: number; y: number; w: number; h: number };
  cookSlots: { x: number; y: number }[];
  cashierArea: { x: number; y: number };
  cashierSlots: { x: number; y: number }[];
  tables: Table[]; // index = tableIndex
  exit: { x: number; y: number };
  /** Ancho/alto del viewBox del SVG. */
  viewBox: { w: number; h: number };
}

export interface Table {
  x: number;
  y: number;
  w: number;
  h: number;
}

const VIEW_W = 820;
const VIEW_H = 520;

// 8 mesas en 4 columnas × 2 filas.
const TABLE_W = 90;
const TABLE_H = 56;
const TABLES_COL_X = [120, 240, 360, 480];
const TABLES_ROW_Y = [200, 290];

function buildTables(): Table[] {
  const tables: Table[] = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      tables.push({
        x: TABLES_COL_X[col],
        y: TABLES_ROW_Y[row],
        w: TABLE_W,
        h: TABLE_H,
      });
    }
  }
  return tables;
}

// Hasta 4 cajas y 4 cocineros visuales.
const CASHIER_SLOT_X = [180, 260, 340, 420];
const COOK_SLOT_X = [640, 690, 740, 790];

export const layout: RestaurantLayout = {
  entrance: { x: 60, y: 80 },
  meseroStation: { x: 220, y: 90 },
  kitchen: { x: 600, y: 40, w: 200, h: 110 },
  cookSlots: COOK_SLOT_X.map((x) => ({ x, y: 95 })),
  cashierArea: { x: 60, y: 400 },
  cashierSlots: CASHIER_SLOT_X.map((x) => ({ x, y: 430 })),
  tables: buildTables(),
  exit: { x: 760, y: 430 },
  viewBox: { w: VIEW_W, h: VIEW_H },
};

/**
 * Devuelve la posición visual (x, y) de un cliente según su etapa y el snapshot
 * de los recursos (para colocar las colas en orden FIFO).
 */
export function positionForCustomer(
  customer: Customer,
  resources: Record<ResourceKind, ResourceSnapshot>,
): { x: number; y: number } {
  switch (customer.stage) {
    case 'arriving':
    case 'waiting_waiter': {
      // Cola de mesero: hilera horizontal justo debajo de la caja del mesero (y > 140).
      const idx = resources.mesero.queueIds.indexOf(customer.id);
      if (idx === -1) {
        return { x: 40 + layout.meseroStation.x, y: layout.meseroStation.y + 80 };
      }
      return { x: 50 + idx * 24, y: 175 };
    }
    case 'ordering': {
      // Siendo atendido por un mesero: junto a la caja del mesero, debajo de los slots.
      return { x: 155, y: 175 };
    }
    case 'waiting_food': {
      // Cola de cocina: hilera a la izquierda de la cocina.
      const idx = resources.cocinero.queueIds.indexOf(customer.id);
      if (idx === -1) {
        // En servicio (cocinando)
        return { x: 540, y: 100 };
      }
      return { x: 540 - idx * 22, y: 130 + (idx % 2) * 18 };
    }
    case 'cooking': {
      return { x: 580, y: 100 };
    }
    case 'waiting_mesa': {
      // Cola de mesas: entre las dos filas de mesas (y ≈ 270).
      const idx = resources.mesa.queueIds.indexOf(customer.id);
      if (idx === -1) return { x: 140, y: 270 };
      return { x: 70 + idx * 22, y: 270 };
    }
    case 'eating': {
      const i = customer.tableIndex ?? 0;
      const t = layout.tables[i] ?? layout.tables[0];
      return { x: t.x + t.w / 2, y: t.y + t.h / 2 };
    }
    case 'waiting_cashier': {
      // Cola de cajas: hilera arriba de la caja (y < 400).
      const idx = resources.caja.queueIds.indexOf(customer.id);
      if (idx === -1) {
        return { x: 480, y: 390 };
      }
      return { x: 60 + idx * 24, y: 390 };
    }
    case 'paying': {
      return { x: 510, y: 430 };
    }
    case 'leaving':
      return { x: layout.exit.x, y: layout.exit.y };
  }
}

export function colorForStage(stage: Customer['stage']): string {
  switch (stage) {
    case 'arriving':
      return '#94a3b8';
    case 'waiting_waiter':
    case 'waiting_food':
    case 'waiting_mesa':
    case 'waiting_cashier':
      return '#f59e0b'; // ámbar: esperando
    case 'ordering':
    case 'cooking':
    case 'paying':
      return '#3b82f6'; // azul: en servicio
    case 'eating':
      return '#10b981'; // verde: disfrutando
    case 'leaving':
      return '#9ca3af';
  }
}

export function labelForStage(stage: Customer['stage']): string {
  switch (stage) {
    case 'arriving':
      return 'Llegando';
    case 'waiting_waiter':
      return 'Esperando mesero';
    case 'ordering':
      return 'Pidiendo';
    case 'waiting_food':
      return 'Esperando comida';
    case 'cooking':
      return 'En cocina';
    case 'waiting_mesa':
      return 'Esperando mesa';
    case 'eating':
      return 'Comiendo';
    case 'waiting_cashier':
      return 'Esperando caja';
    case 'paying':
      return 'Pagando';
    case 'leaving':
      return 'Saliendo';
  }
}

/** Abreviatura corta de la etapa para mostrar como etiqueta en SVG. */
export function abbrevForStage(stage: Customer['stage']): string {
  switch (stage) {
    case 'arriving':
      return 'LLEGA';
    case 'waiting_waiter':
      return 'ESP·MES';
    case 'ordering':
      return 'PIDE';
    case 'waiting_food':
      return 'ESP·COC';
    case 'cooking':
      return 'COCINA';
    case 'waiting_mesa':
      return 'ESP·MESA';
    case 'eating':
      return 'COME';
    case 'waiting_cashier':
      return 'ESP·CAJA';
    case 'paying':
      return 'PAGA';
    case 'leaving':
      return 'SALE';
  }
}