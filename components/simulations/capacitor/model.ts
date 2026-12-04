/**
 * Electrostatic potential and capacitance.
 *
 * Point charge (SI):     V(r) = kq/r,   E = −dV/dr = kq/r²
 *                        work to bring q₀ from ∞ to r: W = q₀ V(r)
 * Parallel plates:       C = ε₀A / (d − t + t/K)     (dielectric slab of thickness t)
 *                        E in the air gap = Q/(ε₀A),  E in the slab = E_air / K
 *                        U = ½CV² = Q²/2C,           energy density u = ½ε₀E²
 * Battery connected:     V is fixed, Q = CV changes.
 * Isolated (no battery): Q is fixed, V = Q/C changes.
 */

export const EPS0 = 8.854e-12; // C²/(N m²)
export const K_E = 8.9875e9; // N m²/C²

/** Potential of a point charge q (C) at distance r (m), in volts. */
export const pointPotential = (q: number, r: number) => (K_E * q) / r;
/** Field magnitude of a point charge, in V/m. */
export const pointField = (q: number, r: number) => (K_E * q) / (r * r);
/** Radius of the equipotential at V (volts) round a point charge q. */
export const equipotentialRadius = (q: number, V: number) => (K_E * q) / V;

export type PlateParams = {
  /** Plate area, cm² */
  A: number;
  /** Plate separation, mm */
  d: number;
  /** Dielectric constant of the slab */
  K: number;
  /** Fraction of the gap the slab fills, 0–1 */
  slab: number;
  /** Battery voltage, V */
  V0: number;
};

/** Capacitance in farads. */
export function capacitance(p: Pick<PlateParams, "A" | "d" | "K" | "slab">) {
  const A = p.A * 1e-4;
  const d = p.d * 1e-3;
  const t = d * Math.min(1, Math.max(0, p.slab));
  return (EPS0 * A) / (d - t + t / p.K);
}

export type PlateState = {
  C: number; // F
  Q: number; // C
  V: number; // V
  /** Field in the air gap, V/m */
  Eair: number;
  /** Field inside the slab, V/m */
  Eslab: number;
  /** Stored energy, J */
  U: number;
};

/**
 * State of the capacitor. With the battery connected V = V0; isolated, the
 * charge stays at `Qisolated` (what it held when disconnected).
 */
export function plateState(p: PlateParams, connected: boolean, Qisolated = 0): PlateState {
  const C = capacitance(p);
  const Q = connected ? C * p.V0 : Qisolated;
  const V = Q / C;
  const Eair = Q / (EPS0 * p.A * 1e-4);
  return { C, Q, V, Eair, Eslab: Eair / p.K, U: (0.5 * Q * Q) / C };
}

/** Energy from the field: ∫ ½ε₀KE² dV over the gap (air and slab). Equal to ½CV². */
export function fieldEnergy(p: PlateParams, s: PlateState) {
  const A = p.A * 1e-4;
  const d = p.d * 1e-3;
  const t = d * p.slab;
  return 0.5 * EPS0 * s.Eair ** 2 * A * (d - t) + 0.5 * EPS0 * p.K * s.Eslab ** 2 * A * t;
}

export const series = (cs: number[]) => 1 / cs.reduce((a, c) => a + 1 / c, 0);
export const parallel = (cs: number[]) => cs.reduce((a, c) => a + c, 0);
