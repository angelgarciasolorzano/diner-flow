import { MinHeap } from 'mnemonist';
import { nanoid } from 'nanoid';
import { createRng, exponential, triangular, type Rng } from './distributions';
import { ResourcePool } from './resources';
import { StatsCollector } from './statistics';
import { defaultParams } from './presets';
import type {
  Customer,
  CustomerStage,
  Kpis,
  ResourceKind,
  ResourceSnapshot,
  SimulationParams,
  TimeSeriesPoint,
} from '../types';

interface ArrivalEvent {
  type: 'ARRIVAL';
  time: number;
  customerId: string;
}

interface StageEndEvent {
  type: 'STAGE_END';
  time: number;
  customerId: string;
  serviceStage: 'ordering' | 'cooking' | 'eating' | 'paying';
  serviceTime: number;
  queueWaitBefore: number;
}

type SimEvent = ArrivalEvent | StageEndEvent;

export class Simulation {
  clock = 0;
  customers = new Map<string, Customer>();

  meseros: ResourcePool;
  cocineros: ResourcePool;
  mesas: ResourcePool;
  cajas: ResourcePool;

  tables: (string | null)[] = [];

  readonly stats = new StatsCollector();
  readonly params: SimulationParams;
  rng: Rng;
  private readonly eventQueue = new MinHeap<SimEvent>(
    (a, b) => a.time - b.time,
  );

  private readonly series: TimeSeriesPoint[] = [];

  constructor(
    params: SimulationParams = defaultParams,
    seed: number = Math.floor(Math.random() * 1e9),
  ) {
    this.params = { ...params };
    this.rng = createRng(seed);
    this.meseros = new ResourcePool('mesero', params.numMeseros);
    this.cocineros = new ResourcePool('cocinero', params.numCocineros);
    this.mesas = new ResourcePool('mesa', params.numMesas);
    this.cajas = new ResourcePool('caja', params.numCajas);
    this.tables = new Array(params.numMesas).fill(null);
    this.scheduleNextArrival(0);
  }

  runUntil(target: number): void {
    while (true) {
      const next = this.eventQueue.peek();
      if (!next || next.time > target) break;
      this.eventQueue.pop();
      this.clock = next.time;
      this.handle(next);
    }
    this.clock = target;
  }

  setCapacity(kind: ResourceKind, newCapacity: number): void {
    const pool = this.pool(kind);
    const oldCapacity = pool.capacity;
    pool.capacity = Math.max(0, Math.floor(newCapacity));
    if (kind === 'mesa') {
      if (pool.capacity > this.tables.length) {
        for (let i = this.tables.length; i < pool.capacity; i++) {
          this.tables.push(null);
        }
      } else if (pool.capacity < this.tables.length) {
        for (let i = this.tables.length - 1; i >= pool.capacity; i--) {
          this.tables.pop();
        }
      }
    }
    if (pool.capacity > oldCapacity) {
      this.promoteQueue(kind);
    }
  }

  reset(seed?: number): void {
    this.clock = 0;
    this.customers.clear();
    this.meseros.reset();
    this.cocineros.reset();
    this.mesas.reset();
    this.cajas.reset();
    this.tables = new Array(this.params.numMesas).fill(null);
    this.stats.reset();
    this.series.length = 0;
    if (seed !== undefined) {
      this.rng = createRng(seed);
    }
    this.eventQueue.clear();
    this.scheduleNextArrival(0);
  }

  snapshot(): {
    clock: number;
    customers: Customer[];
    resources: Record<ResourceKind, ResourceSnapshot>;
    kpis: Kpis;
    series: TimeSeriesPoint[];
    tableOccupants: (string | null)[];
    numMesas: number;
  } {
    this.meseros.accumulateUtilization(this.clock);
    this.cocineros.accumulateUtilization(this.clock);
    this.mesas.accumulateUtilization(this.clock);
    this.cajas.accumulateUtilization(this.clock);

    const inSystem = Array.from(this.customers.values());
    const resources = {
      mesero: this.snapshotResource('mesero'),
      cocinero: this.snapshotResource('cocinero'),
      mesa: this.snapshotResource('mesa'),
      caja: this.snapshotResource('caja'),
    };
    const kpis = this.stats.buildKpis(this.clock, inSystem.length, {
      mesero: this.meseros,
      cocinero: this.cocineros,
      mesa: this.mesas,
      caja: this.cajas,
    });
    return {
      clock: this.clock,
      customers: inSystem,
      resources,
      kpis,
      series: this.series.slice(),
      tableOccupants: this.tables.slice(),
      numMesas: this.mesas.capacity,
    };
  }

  private snapshotResource(kind: ResourceKind): ResourceSnapshot {
    const pool = this.pool(kind);
    return {
      kind,
      capacity: pool.capacity,
      busy: pool.busy,
      queueLength: pool.queueLength,
      queueIds: pool.getQueueIds(),
    };
  }

  sampleSeries(): void {
    const point = this.stats.sample(this.clock, {
      mesero: this.meseros,
      cocinero: this.cocineros,
      mesa: this.mesas,
      caja: this.cajas,
    });
    this.series.push(point);
    if (this.series.length > this.stats.maxPoints) {
      this.series.shift();
    }
  }

  private handle(event: SimEvent): void {
    if (event.type === 'ARRIVAL') {
      this.handleArrival(event);
    } else {
      this.handleStageEnd(event);
    }
  }

  private handleArrival(event: ArrivalEvent): void {
    const customer: Customer = {
      id: event.customerId,
      stage: 'arriving',
      arrivedAt: event.time,
      stageStartedAt: event.time,
    };
    this.customers.set(event.customerId, customer);
    this.scheduleNextArrival(event.time);
    if (this.mesas.tryAssign(customer.id)) {
      this.assignTableIndex(customer);
      customer.stage = 'waiting_waiter';
      customer.stageStartedAt = this.clock;
      this.requestMesero(customer);
    } else {
      customer.stage = 'waiting_table';
      customer.stageStartedAt = this.clock;
    }
  }

  private requestMesero(customer: Customer): void {
    const pool = this.pool('mesero');
    if (pool.tryAssign(customer.id)) {
      this.startService(customer, 'ordering', this.params.orderingTime, 0);
    }
  }

  private requestResource(
    customer: Customer,
    queueStage: CustomerStage,
    resourceKind: ResourceKind,
    serviceStage: CustomerStage,
    durationTriangular: [number, number, number],
  ): void {
    customer.stage = queueStage;
    customer.stageStartedAt = this.clock;
    const pool = this.pool(resourceKind);
    if (pool.tryAssign(customer.id)) {
      this.startService(customer, serviceStage, durationTriangular, 0);
    }
  }

  private startService(
    customer: Customer,
    serviceStage: CustomerStage,
    durationTriangular: [number, number, number],
    queueWaitBefore: number,
  ): void {
    customer.stage = serviceStage;
    customer.stageStartedAt = this.clock;
    const duration = triangular(
      this.rng,
      durationTriangular[0],
      durationTriangular[1],
      durationTriangular[2],
    );
    if (
      serviceStage !== 'ordering' &&
      serviceStage !== 'cooking' &&
      serviceStage !== 'eating' &&
      serviceStage !== 'paying'
    ) {
      return;
    }
    const event: StageEndEvent = {
      type: 'STAGE_END',
      time: this.clock + duration,
      customerId: customer.id,
      serviceStage,
      serviceTime: duration,
      queueWaitBefore,
    };
    this.eventQueue.push(event);
  }

  private handleStageEnd(event: StageEndEvent): void {
    const customer = this.customers.get(event.customerId);
    if (!customer) return;
    const resourceKind = this.resourceFor(event.serviceStage);
    const pool = this.pool(resourceKind);

    if (resourceKind !== 'mesa') {
      const promotedId = pool.release();
      if (promotedId) {
        const promoted = this.customers.get(promotedId);
        if (promoted) {
          const wait = this.clock - promoted.stageStartedAt;
          this.resumeService(promoted, event.serviceStage, wait);
        }
      }
    }

    this.advanceAfterService(customer, event);
  }

  private resourceFor(stage: StageEndEvent['serviceStage']): ResourceKind {
    switch (stage) {
      case 'ordering':
        return 'mesero';
      case 'cooking':
        return 'cocinero';
      case 'eating':
        return 'mesa';
      case 'paying':
        return 'caja';
    }
  }

  private resumeService(
    customer: Customer,
    stage: StageEndEvent['serviceStage'],
    wait: number,
  ): void {
    switch (stage) {
      case 'ordering':
        this.startService(customer, 'ordering', this.params.orderingTime, wait);
        break;
      case 'cooking':
        this.startService(customer, 'cooking', this.params.cookingTime, wait);
        break;
      case 'eating':
        this.startService(customer, 'eating', this.params.eatingTime, wait);
        break;
      case 'paying':
        this.startService(customer, 'paying', this.params.paymentTime, wait);
        break;
    }
  }

  private advanceAfterService(
    customer: Customer,
    event: StageEndEvent,
  ): void {
    switch (event.serviceStage) {
      case 'ordering':
        this.requestResource(
          customer,
          'waiting_food',
          'cocinero',
          'cooking',
          this.params.cookingTime,
        );
        break;
      case 'cooking':
        this.startService(customer, 'eating', this.params.eatingTime, 0);
        break;
      case 'eating':
        this.releaseMesaAndAdvance(customer);
        this.requestResource(
          customer,
          'waiting_cashier',
          'caja',
          'paying',
          this.params.paymentTime,
        );
        break;
      case 'paying':
        customer.stage = 'leaving';
        customer.finishedAt = this.clock;
        customer.totalTimeInSystem = this.clock - customer.arrivedAt;
        this.stats.recordFinish(
          customer.totalTimeInSystem,
          event.queueWaitBefore,
        );
        this.customers.delete(customer.id);
        break;
    }
  }

  private releaseMesaAndAdvance(customer: Customer): void {
    const idx = this.tables.indexOf(customer.id);
    if (idx >= 0) {
      this.tables[idx] = null;
    }
    customer.tableIndex = undefined;
    const promotedId = this.mesas.release();
    if (promotedId) {
      const promoted = this.customers.get(promotedId);
      if (promoted) {
        this.assignTableIndex(promoted);
        promoted.stage = 'waiting_waiter';
        promoted.stageStartedAt = this.clock;
        this.requestMesero(promoted);
      }
    }
  }

  private assignTableIndex(customer: Customer): void {
    const idx = this.tables.findIndex((t) => t === null);
    if (idx >= 0) {
      this.tables[idx] = customer.id;
      customer.tableIndex = idx;
    }
  }

  private promoteQueue(kind: ResourceKind): void {
    const pool = this.pool(kind);
    while (pool.busy < pool.capacity) {
      const nextId = pool.release();
      if (!nextId) break;
      const customer = this.customers.get(nextId);
      if (!customer) continue;
      const wait = this.clock - customer.stageStartedAt;
      if (kind === 'mesero') {
        this.startService(customer, 'ordering', this.params.orderingTime, wait);
      } else if (kind === 'cocinero') {
        this.startService(customer, 'cooking', this.params.cookingTime, wait);
      } else if (kind === 'mesa') {
        this.assignTableIndex(customer);
        customer.stage = 'waiting_waiter';
        customer.stageStartedAt = this.clock;
        this.requestMesero(customer);
        void wait;
      } else if (kind === 'caja') {
        this.startService(customer, 'paying', this.params.paymentTime, wait);
      }
    }
  }

  private scheduleNextArrival(fromTime: number): void {
    const meanInterarrival = 60 / this.params.arrivalRatePerHour;
    const interarrival = exponential(this.rng, meanInterarrival);
    const event: ArrivalEvent = {
      type: 'ARRIVAL',
      time: fromTime + interarrival,
      customerId: nanoid(6),
    };
    this.eventQueue.push(event);
  }

  private pool(kind: ResourceKind): ResourcePool {
    switch (kind) {
      case 'mesero':
        return this.meseros;
      case 'cocinero':
        return this.cocineros;
      case 'mesa':
        return this.mesas;
      case 'caja':
        return this.cajas;
    }
  }
}
