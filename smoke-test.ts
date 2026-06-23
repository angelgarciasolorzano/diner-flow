// Smoke test del motor con el nuevo flujo (mesa al llegar).

import { Simulation } from './src/simulation/engine';
import { defaultParams } from './src/simulation/presets';

const params = {
  ...defaultParams,
  arrivalRatePerHour: 20,
  numMesas: 6,
  numMeseros: 2,
  numCocineros: 2,
  numCajas: 2,
};

function stageBreakdown(customers: { stage: string }[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const c of customers) {
    counts[c.stage] = (counts[c.stage] ?? 0) + 1;
  }
  return counts;
}

const sim = new Simulation(params, 42);

console.log('=== t=30min ===');
sim.runUntil(30);
let snap = sim.snapshot();
console.log('Servidos:', snap.kpis.customersServed, '· En sistema:', snap.kpis.customersInSystem);
console.log('Etapas:', JSON.stringify(stageBreakdown(snap.customers)));
console.log('Colas: mesa=' + snap.kpis.queueLengths.mesa + ' mesero=' + snap.kpis.queueLengths.mesero + ' cocina=' + snap.kpis.queueLengths.cocinero + ' caja=' + snap.kpis.queueLengths.caja);
console.log('ρ: mesa=' + (snap.kpis.utilization.mesa * 100).toFixed(0) + '% mesero=' + (snap.kpis.utilization.mesero * 100).toFixed(0) + '% cocina=' + (snap.kpis.utilization.cocinero * 100).toFixed(0) + '% caja=' + (snap.kpis.utilization.caja * 100).toFixed(0) + '%');

console.log('\n=== t=60min ===');
sim.runUntil(60);
snap = sim.snapshot();
console.log('Servidos:', snap.kpis.customersServed, '· En sistema:', snap.kpis.customersInSystem);
console.log('Etapas:', JSON.stringify(stageBreakdown(snap.customers)));
console.log('W promedio:', snap.kpis.averageTimeInSystem.toFixed(2), 'min');
console.log('Colas: mesa=' + snap.kpis.queueLengths.mesa + ' mesero=' + snap.kpis.queueLengths.mesero + ' cocina=' + snap.kpis.queueLengths.cocinero + ' caja=' + snap.kpis.queueLengths.caja);

console.log('\n=== Con solo 2 mesas (cuello en mesa) ===');
const sim2 = new Simulation({ ...params, numMesas: 2 }, 42);
sim2.runUntil(60);
const snap2 = sim2.snapshot();
console.log('Servidos:', snap2.kpis.customersServed, '· En sistema:', snap2.kpis.customersInSystem);
console.log('Etapas:', JSON.stringify(stageBreakdown(snap2.customers)));
console.log('W promedio:', snap2.kpis.averageTimeInSystem.toFixed(2), 'min');
