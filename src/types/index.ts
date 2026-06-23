// Tipos compartidos entre el motor DES y la UI.

export type CustomerStage =
  | 'arriving'
  | 'waiting_table'
  | 'waiting_waiter'
  | 'ordering'
  | 'waiting_food'
  | 'cooking'
  | 'eating'
  | 'waiting_cashier'
  | 'paying'
  | 'leaving';

export type ResourceKind = 'mesero' | 'cocinero' | 'mesa' | 'caja';

export interface Customer {
  id: string;
  stage: CustomerStage;
  arrivedAt: number; // tiempo sim (min)
  stageStartedAt: number; // cuándo entró a la etapa actual
  tableIndex?: number; // mesa asignada mientras come
  finishedAt?: number; // cuándo salió del sistema
  totalTimeInSystem?: number;
}

export interface ResourceSnapshot {
  kind: ResourceKind;
  capacity: number;
  busy: number;
  queueLength: number;
  queueIds: string[];
}

export interface Kpis {
  clockMinutes: number;
  customersInSystem: number;
  customersServed: number;
  averageTimeInSystem: number;
  averageQueueWait: number;
  utilization: Record<ResourceKind, number>;
  queueLengths: Record<ResourceKind, number>;
  capacities: Record<ResourceKind, number>;
}

export interface TimeSeriesPoint {
  t: number;
  queueCaja: number;
  queueCocina: number;
  queueMesero: number;
  utilCaja: number;
  utilCocina: number;
  utilMesero: number;
}

export interface SimulationParams {
  arrivalRatePerHour: number;
  numMesas: number;
  numMeseros: number;
  numCocineros: number;
  numCajas: number;
  // Distribuciones (triangular): [min, mode, max] en minutos
  orderingTime: [number, number, number];
  cookingTime: [number, number, number];
  eatingTime: [number, number, number];
  paymentTime: [number, number, number];
}
