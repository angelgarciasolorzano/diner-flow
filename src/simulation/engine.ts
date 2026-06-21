// Motor de Simulación de Eventos Discretos (DES).
// Sin librerías de simulación: la lógica se escribe a mano
// porque es la parte que se califica en la clase.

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

// --- Eventos internos del motor ---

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
  serviceTime: number; // duración de este servicio
  queueWaitBefore: number; // tiempo que esperó en cola antes de este servicio
}

type SimEvent = ArrivalEvent | StageEndEvent;

export class Simulation {
  clock = 0;
  customers = new Map<string, Customer>();

  // Pool de recursos (4 tipos, capacidades modificables en vivo).
  meseros: ResourcePool;
  cocineros: ResourcePool;
  mesas: ResourcePool;
  cajas: ResourcePool;

  // Tablas indexadas 0..numMesas-1 → id de cliente sentado o null.
  // (Las mesas son visualmente distinguibles aunque operativamente idénticas.)
  tables: (string | null)[] = [];

  readonly stats = new StatsCollector();
  readonly params: SimulationParams;
  rng: Rng;
  private readonly eventQueue = new MinHeap<SimEvent>(
    (a, b) => a.time - b.time,
  );

  // Series temporales (para sparklines).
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

  // ---------- API pública ----------

  /** Avanza el reloj y procesa eventos hasta que clock ≥ target (síncrono). */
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

  /** Cambia la capacidad de un recurso (en caliente, sin expulsar a nadie en servicio). */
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

  /** Reinicia la simulación con la misma configuración. */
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

  /** Snapshot del estado actual para la UI. */
  snapshot(): {
    clock: number;
    customers: Customer[];
    resources: Record<ResourceKind, ResourceSnapshot>;
    kpis: Kpis;
    series: TimeSeriesPoint[];
    tableOccupants: (string | null)[];
    numMesas: number;
  } {
    // Acumular utilización hasta el reloj actual antes de calcular las KPIs.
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

  /** Muestrea las series temporales. Llamar periódicamente. */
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

  // ---------- Manejo de eventos ----------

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
    // Primero: intentar asignar una mesa. Si hay, sentar al cliente y pasar a esperar mesero.
    // Si no, queda en 'waiting_table' (en la entrada, haciendo cola para mesa).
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

  /** Pide un mesero para un cliente ya sentado. Si hay libre, empieza 'ordering'; si no, queda en 'waiting_waiter'. */
  private requestMesero(customer: Customer): void {
    const pool = this.pool('mesero');
    if (pool.tryAssign(customer.id)) {
      this.startService(customer, 'ordering', this.params.orderingTime, 0);
    }
  }

  /**
   * Pone al cliente en cola para `resourceKind` o, si hay capacidad libre,
   * le asigna el recurso y agenda el fin del servicio.
   */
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

  /** Programa el fin del servicio actual del cliente. */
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

    // Para mesa NO liberamos aquí: la liberación y la promoción del siguiente
    // 'waiting_table' se hace de forma atómica en `releaseMesaAndAdvance`
    // (la promoción es especial: el promovido NO está comiendo, va a waiting_waiter).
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

    // Hacer avanzar al cliente actual a la siguiente etapa.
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

  /** Reanuda el servicio de un cliente que estaba en cola. */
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
        // Terminó de pedir → enviar orden a cocina (sigue sentado en su mesa).
        this.requestResource(
          customer,
          'waiting_food',
          'cocinero',
          'cooking',
          this.params.cookingTime,
        );
        break;
      case 'cooking':
        // Comida lista → comer en su mesa (no cambia de mesa).
        this.startService(customer, 'eating', this.params.eatingTime, 0);
        break;
      case 'eating':
        // Terminó de comer → liberar mesa (promoviendo al siguiente en cola de mesa)
        // y luego ir a pagar.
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
        // Salió del sistema.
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

  /**
   * Libera la mesa del cliente y, si había alguien en cola de mesa
   * ('waiting_table'), lo sienta y le pide un mesero.
   * Este es el ÚNICO punto donde se libera una mesa (evita doble release).
   */
  private releaseMesaAndAdvance(customer: Customer): void {
    // Limpiar el slot de la mesa (buscamos por id por si tableIndex quedó sucio).
    const idx = this.tables.indexOf(customer.id);
    if (idx >= 0) {
      this.tables[idx] = null;
    }
    customer.tableIndex = undefined;
    // Liberar la mesa. Si hay alguien en cola, promover.
    const promotedId = this.mesas.release();
    if (promotedId) {
      const promoted = this.customers.get(promotedId);
      if (promoted) {
        // Sentamos al promovido y le pedimos mesero.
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

  /** Promueve clientes en cola de un recurso cuando aumenta su capacidad. */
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
        // Subimos capacidad de mesa: sentar al siguiente 'waiting_table' y pedir mesero.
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
