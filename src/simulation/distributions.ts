// Generador de números aleatorios seeded (mulberry32) + muestreos de distribuciones.

export type Rng = () => number;

/** Crea un RNG determinista (mulberry32). Misma semilla ⇒ misma secuencia. */
export function createRng(seed: number = 1): Rng {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Muestra una variable exponencial con la media indicada (minutos). */
export function exponential(rng: Rng, mean: number): number {
  // Protección: rng puede devolver 1.0 (probabilidad 1/2^32) pero nos cuidamos igual.
  const u = Math.max(rng(), 1e-12);
  return -mean * Math.log(u);
}

/** Muestra una variable triangular en [min, max] con modo `mode`. */
export function triangular(
  rng: Rng,
  min: number,
  mode: number,
  max: number,
): number {
  const u = rng();
  const f = (mode - min) / (max - min);
  if (u < f) {
    return min + Math.sqrt(u * (max - min) * (mode - min));
  }
  return max - Math.sqrt((1 - u) * (max - min) * (max - mode));
}
