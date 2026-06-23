// Genera 3 muestras de 40 clientes cada una, ejecutando el motor real del proyecto
// y registrando, por cliente, los tiempos exactos de cada etapa.
// NO modifica código del proyecto. Solo lee el motor y exporta un JSON.
//
// Salida: samples.json
// {
//   "bajo":   { seed, lambda, params, clientes: [ { n, tLlegada, ..., tSistema } ] },
//   "medio":  { ... },
//   "alto":   { ... }
// }

import { Simulation } from './src/simulation/engine.ts';

// Implementación del motor paralela a src/simulation/engine.ts, pero con
// instrumentación: emite un log con cada transición de etapa y cada release.
// Se reusa la MISMA RNG (mulberry32 + exponencial + triangular) y los mismos
// pools (FIFO + release-and-promote) y la misma lógica de promoción de mesa.

import { createRng, exponential, triangular } from './src/simulation/distributions.ts';
import { ResourcePool } from './src/simulation/resources.ts';

class InstrumentedSim {
  constructor(params, seed) {
    this.params = params;
    this.clock = 0;
    this.rng = createRng(seed);
    this.meseros = new ResourcePool('mesero', params.numMeseros);
    this.cocineros = new ResourcePool('cocinero', params.numCocineros);
    this.mesas = new ResourcePool('mesa', params.numMesas);
    this.cajas = new ResourcePool('caja', params.numCajas);
    this.tables = new Array(params.numMesas).fill(null);
    this.customers = new Map();
    this.logs = new Map();
    this.events = [];
    this._nextId = 1;
    this.scheduleNextArrival(0);
  }

  _newCid() {
    const id = 'C' + String(this._nextId).padStart(3, '0');
    this._nextId++;
    return id;
  }

  // -------- scheduling --------
  push(ev) { this.events.push(ev); this.events.sort((a, b) => a.t - b.t); }
  pop()    { return this.events.shift(); }
  peek()   { return this.events[0]; }

  scheduleNextArrival(from) {
    const mean = 60 / this.params.arrivalRatePerHour;
    const dt = exponential(this.rng, mean);
    this.push({ type: 'A', t: from + dt, cid: null });
  }

  // -------- logging --------
  log(cid, stage, extra = {}) {
    if (!this.logs.has(cid)) this.logs.set(cid, []);
    this.logs.get(cid).push({ t: this.clock, stage, ...extra });
  }

  // -------- handlers (replica 1:1 de engine.ts) --------
  handleArrival() {
    const cid = this._newCid();
    const customer = {
      id: cid, stage: 'arriving', arrivedAt: this.clock,
      tableIndex: undefined,
    };
    this.customers.set(cid, customer);
    this.log(cid, 'arriving');
    this.scheduleNextArrival(this.clock);

    if (this.mesas.tryAssign(cid)) {
      const idx = this.tables.findIndex((t) => t === null);
      this.tables[idx] = cid;
      customer.tableIndex = idx;
      customer.stage = 'waiting_waiter';
      this.log(cid, 'waiting_waiter', { mesa: idx });
      this.requestMesero(cid);
    } else {
      customer.stage = 'waiting_table';
      this.log(cid, 'waiting_table', { queue: this.mesas.queueLength });
    }
  }

  requestMesero(cid) {
    const c = this.customers.get(cid);
    if (this.meseros.tryAssign(cid)) {
      this.startService(cid, 'ordering', this.params.orderingTime, 0);
    } else {
      this.log(cid, 'waiting_waiter_queue', { qlen: this.meseros.queueLength });
    }
  }

  requestResource(cid, queueStage, kind, serviceStage, tri) {
    const c = this.customers.get(cid);
    c.stage = queueStage;
    this.log(cid, queueStage, { qlen: this[kind].queueLength });
    if (this[kind].tryAssign(cid)) {
      this.startService(cid, serviceStage, tri, 0);
    }
  }

  startService(cid, serviceStage, tri, queueWaitBefore) {
    const c = this.customers.get(cid);
    c.stage = serviceStage;
    const d = triangular(this.rng, tri[0], tri[1], tri[2]);
    this.log(cid, serviceStage, { dur: d, qWait: queueWaitBefore });
    this.push({ type: 'S', t: this.clock + d, cid, serviceStage, dur: d, qWait: queueWaitBefore });
  }

  handleStageEnd(ev) {
    const c = this.customers.get(ev.cid);
    if (!c) return;
    const kind = { ordering: 'meseros', cooking: 'cocineros', eating: 'mesas', paying: 'cajas' }[ev.serviceStage];
    const pool = this[kind];

    if (kind !== 'mesas') {
      const promoted = pool.release();
      if (promoted) {
        const wait = this.clock - (this.logs.get(promoted).at(-1).t);
        this.resumeService(promoted, ev.serviceStage, wait);
      }
    }

    this.advanceAfterService(ev);
  }

  resumeService(cid, stage, wait) {
    if (stage === 'ordering') this.startService(cid, 'ordering', this.params.orderingTime, wait);
    if (stage === 'cooking')  this.startService(cid, 'cooking',  this.params.cookingTime,  wait);
    if (stage === 'eating')   this.startService(cid, 'eating',   this.params.eatingTime,   wait);
    if (stage === 'paying')   this.startService(cid, 'paying',   this.params.paymentTime,  wait);
  }

  advanceAfterService(ev) {
    const c = this.customers.get(ev.cid);
    if (ev.serviceStage === 'ordering') {
      this.requestResource(ev.cid, 'waiting_food', 'cocineros', 'cooking', this.params.cookingTime);
    } else if (ev.serviceStage === 'cooking') {
      this.startService(ev.cid, 'eating', this.params.eatingTime, 0);
    } else if (ev.serviceStage === 'eating') {
      this.releaseMesaAndAdvance(ev.cid);
      this.requestResource(ev.cid, 'waiting_cashier', 'cajas', 'paying', this.params.paymentTime);
    } else if (ev.serviceStage === 'paying') {
      c.stage = 'leaving';
      c.finishedAt = this.clock;
      c.totalTimeInSystem = this.clock - c.arrivedAt;
      this.log(ev.cid, 'leaving', { W: c.totalTimeInSystem });
      this.customers.delete(ev.cid);
    }
  }

  releaseMesaAndAdvance(cid) {
    const idx = this.tables.indexOf(cid);
    if (idx >= 0) this.tables[idx] = null;
    const c = this.customers.get(cid);
    c.tableIndex = undefined;
    const promoted = this.mesas.release();
    if (promoted) {
      const pc = this.customers.get(promoted);
      const ni = this.tables.findIndex((t) => t === null);
      this.tables[ni] = promoted;
      pc.tableIndex = ni;
      pc.stage = 'waiting_waiter';
      this.log(promoted, 'waiting_waiter', { mesa: ni });
      this.requestMesero(promoted);
    }
  }

  runUntil(target) {
    while (true) {
      const nx = this.peek();
      if (!nx || nx.t > target) break;
      this.events.shift();
      this.clock = nx.t;
      if (nx.type === 'A') this.handleArrival();
      else this.handleStageEnd(nx);
    }
    this.clock = target;
  }

  finishedIds() {
    // cliente que ya tiene 'leaving' en su log
    return [...this.logs.entries()].filter(([, log]) => log.at(-1).stage === 'leaving').map(([id]) => id);
  }

  buildSample(n) {
    // toma los primeros n clientes que salieron
    const ids = [...this.logs.keys()].sort((a, b) => {
      const la = this.logs.get(a).find((e) => e.stage === 'arriving').t;
      const lb = this.logs.get(b).find((e) => e.stage === 'arriving').t;
      return la - lb;
    });
    const rows = [];
    let nro = 0;
    for (const id of ids) {
      const log = this.logs.get(id);
      if (log.at(-1).stage !== 'leaving') continue;
      nro++;
      const get = (s) => log.find((e) => e.stage === s);
      const tArr = get('arriving').t;
      // Espera en cola para mesa
      const wt = log.find((e) => e.stage === 'waiting_table');
      const tMesaOK = wt ? this._tAfter(wt.t, log, 'waiting_waiter') : tArr;
      const tEspMesa = tMesaOK - tArr;
      // Espera mesero
      const wm = log.find((e) => e.stage === 'waiting_waiter' && e.qlen !== undefined);
      // en realidad, después de mesa viene waiting_waiter; si inmediatamente hay 'ordering' fue 0
      const tEspMesero = ev_w_between(log, 'waiting_waiter', 'ordering');
      const tOrdering = ev_w_between(log, 'ordering', 'waiting_food');
      const tEspCocina = ev_w_between(log, 'waiting_food', 'cooking');
      const tCooking = ev_w_between(log, 'cooking', 'waiting_cashier');
      const tEspCaja = ev_w_between(log, 'waiting_cashier', 'paying');
      const tPaying = ev_w_between(log, 'paying', 'leaving');
      const tSalida = log.at(-1).t;

      const tServicio = tOrdering + tCooking + tPaying;
      const tEsperaTotal = tEspMesa + tEspMesero + tEspCocina + tEspCaja;
      const tSistema = tSalida - tArr;

      rows.push({
        n: nro,
        id,
        tLlegada: round(tArr),
        horaLlegada: fmtHora(tArr),
        hInicioServicio: round(tMesaOK),
        tEspMesa: round(tEspMesa),
        tEspMesero: round(tEspMesero),
        tOrdering: round(tOrdering),
        tEspCocina: round(tEspCocina),
        tCooking: round(tCooking),
        tEspCaja: round(tEspCaja),
        tPaying: round(tPaying),
        tEsperaTotal: round(tEsperaTotal),
        tServicio: round(tServicio),
        tSistema: round(tSistema),
      });
      if (rows.length >= n) break;
    }
    return rows;
  }

  _tAfter(t0, log, stage) {
    const e = log.find((e) => e.t > t0 && e.stage === stage);
    return e ? e.t : t0;
  }
}

function ev_w_between(log, a, b) {
  // tiempo en etapa `a` (esperando el servicio) antes de pasar a `b`
  const ea = log.find((e) => e.stage === a);
  if (!ea) return 0;
  const eb = log.find((e) => e.t >= ea.t && e.stage === b);
  if (!eb) return 0;
  return Math.max(0, eb.t - ea.t);
}

function round(x) { return Math.round(x * 10) / 10; }
function fmtHora(t) {
  // 0 min = 11:00 am
  const base = 11 * 60;
  const total = base + t;
  const h = Math.floor(total / 60) % 24;
  const m = Math.floor(total % 60);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

const baseParams = {
  numMesas: 6,
  numMeseros: 2,
  numCocineros: 2,
  numCajas: 1,
  orderingTime: [0.5, 1, 2],
  cookingTime: [5, 8, 15],
  eatingTime: [15, 25, 45],
  paymentTime: [0.5, 1.5, 3],
};

const scenarios = [
  { name: 'bajo',  lambda:  5, seed: 1001 },
  { name: 'medio', lambda: 15, seed: 2002 },
  { name: 'alto',  lambda: 30, seed: 3003 },
];

const out = {};
for (const sc of scenarios) {
  const sim = new InstrumentedSim({ ...baseParams, arrivalRatePerHour: sc.lambda }, sc.seed);
  // correr "el día": lo necesario para sacar 40 clientes
  for (let t = 0; t < 60 * 24; t += 1) sim.runUntil(t + 1);
  const rows = sim.buildSample(40);
  out[sc.name] = {
    label: sc.name === 'bajo' ? 'Bajo uso' : sc.name === 'medio' ? 'Uso intermedio' : 'Saturación',
    lambda: sc.lambda,
    seed: sc.seed,
    params: { ...baseParams, arrivalRatePerHour: sc.lambda },
    clientes: rows,
  };
}

import { writeFileSync } from 'node:fs';
writeFileSync('samples.json', JSON.stringify(out, null, 2));
console.log('OK · samples.json escrito con', Object.values(out).map(s => s.clientes.length).join(' / '), 'clientes');
