import type { SimulationParams } from '../types';

export const defaultParams: SimulationParams = {
  arrivalRatePerHour: 20,
  numMesas: 8,
  numMeseros: 2,
  numCocineros: 2,
  numCajas: 1,
  orderingTime: [0.5, 1, 2],
  cookingTime: [5, 8, 15],
  eatingTime: [15, 25, 45],
  paymentTime: [0.5, 1.5, 3],
};
