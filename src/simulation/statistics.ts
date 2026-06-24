import type { Kpis, ResourceKind, TimeSeriesPoint } from '../types';
import type { ResourcePool } from './resources';

const ALL_KINDS: ResourceKind[] = ['mesero', 'cocinero', 'mesa', 'caja'];

export class StatsCollector {
  private finishedTotalTime: number[] = [];
  private queueWaitSamples: number[] = [];

  private readonly maxSeriesPoints = 240;

  recordFinish(totalTimeInSystem: number, queueWaitSum: number): void {
    this.finishedTotalTime.push(totalTimeInSystem);
    this.queueWaitSamples.push(queueWaitSum);
  }

  averageTimeInSystem(): number {
    if (this.finishedTotalTime.length === 0) return 0;
    const sum = this.finishedTotalTime.reduce((a, b) => a + b, 0);
    return sum / this.finishedTotalTime.length;
  }

  averageQueueWait(): number {
    if (this.queueWaitSamples.length === 0) return 0;
    const sum = this.queueWaitSamples.reduce((a, b) => a + b, 0);
    return sum / this.queueWaitSamples.length;
  }

  customersServed(): number {
    return this.finishedTotalTime.length;
  }

  sample(
    now: number,
    resources: Record<ResourceKind, ResourcePool>,
  ): TimeSeriesPoint {
    for (const kind of ALL_KINDS) {
      resources[kind].accumulateUtilization(now);
    }
    return {
      t: now,
      queueCaja: resources.caja.queueLength,
      queueCocina: resources.cocinero.queueLength,
      queueMesero: resources.mesero.queueLength,
      utilCaja: resources.caja.utilization(now),
      utilCocina: resources.cocinero.utilization(now),
      utilMesero: resources.mesero.utilization(now),
    };
  }

  buildKpis(
    now: number,
    customersInSystem: number,
    resources: Record<ResourceKind, ResourcePool>,
  ): Kpis {
    const utilization = {} as Record<ResourceKind, number>;
    const queueLengths = {} as Record<ResourceKind, number>;
    const capacities = {} as Record<ResourceKind, number>;
    for (const kind of ALL_KINDS) {
      utilization[kind] = resources[kind].utilization(now);
      queueLengths[kind] = resources[kind].queueLength;
      capacities[kind] = resources[kind].capacity;
    }
    return {
      clockMinutes: now,
      customersInSystem,
      customersServed: this.customersServed(),
      averageTimeInSystem: this.averageTimeInSystem(),
      averageQueueWait: this.averageQueueWait(),
      utilization,
      queueLengths,
      capacities,
    };
  }

  reset(): void {
    this.finishedTotalTime.length = 0;
    this.queueWaitSamples.length = 0;
  }

  get maxPoints(): number {
    return this.maxSeriesPoints;
  }
}
