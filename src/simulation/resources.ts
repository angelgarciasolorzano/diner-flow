// Pool de recursos con capacidad modificable y cola FIFO.
// Patrón estándar de DES: "release-and-assign".

import type { ResourceKind } from '../types';

export class ResourcePool {
  readonly kind: ResourceKind;
  capacity: number;
  private busyCount = 0;
  private readonly _queue: string[] = [];
  private totalServed = 0;
  private busyTimeAccum = 0; // minutos·recursos ocupados (para calcular ρ)
  private lastSampleAt = 0;

  constructor(kind: ResourceKind, capacity: number) {
    this.kind = kind;
    this.capacity = capacity;
  }

  get busy(): number {
    return this.busyCount;
  }

  get queueLength(): number {
    return this._queue.length;
  }

  /** Copia inmutable del orden actual de la cola (clientes esperando). */
  getQueueIds(): string[] {
    return this._queue.slice();
  }

  get served(): number {
    return this.totalServed;
  }

  /** Intenta asignar el recurso. Devuelve true si entró en servicio, false si quedó en cola. */
  tryAssign(customerId: string): boolean {
    if (this.busyCount < this.capacity) {
      this.busyCount++;
      return true;
    }
    this._queue.push(customerId);
    return false;
  }

  /**
   * Libera una unidad. Si hay alguien en cola, lo asigna de inmediato
   * y devuelve su id; si no, devuelve null.
   */
  release(): string | null {
    if (this.busyCount === 0) return null;
    const next = this._queue.shift();
    if (next !== undefined) {
      // ya está contado como busy; la unidad sigue ocupada con el siguiente cliente.
      this.totalServed++;
      return next;
    }
    this.busyCount--;
    return null;
  }

  /** Tiempo·recursos ocupados desde `lastSampleAt` hasta `now`. Llamar antes de samplear. */
  accumulateUtilization(now: number): void {
    const dt = Math.max(0, now - this.lastSampleAt);
    this.busyTimeAccum += dt * this.busyCount;
    this.lastSampleAt = now;
  }

  /** Utilización acumulada = busyTimeAccum / (clock * capacity). */
  utilization(now: number): number {
    if (now <= 0 || this.capacity === 0) return 0;
    return this.busyTimeAccum / (now * this.capacity);
  }

  reset(): void {
    this._queue.length = 0;
    this.busyCount = 0;
    this.totalServed = 0;
    this.busyTimeAccum = 0;
    this.lastSampleAt = 0;
  }
}
