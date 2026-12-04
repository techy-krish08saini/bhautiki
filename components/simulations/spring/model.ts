/**
 * Block–spring oscillator on a frictionless floor (NCERT Class 11, Oscillations).
 * Released from rest at x = A, so the analytic solution is exact:
 *
 *   ω = √(k/m)            angular frequency   [rad/s]   k in N/m, m in kg
 *   T = 2π/ω = 2π√(m/k)   period              [s]
 *   x(t) = A cos ωt       displacement        [m]
 *   v(t) = −Aω sin ωt     velocity            [m/s]
 *   a(t) = −ω² x          acceleration        [m/s²]
 *   F = −kx               restoring force     [N]   (Hooke's law)
 *   KE = ½mv², PE = ½kx², E = ½kA²            [J]   (E constant)
 */
export type SpringParams = { m: number; k: number; A: number };

export type SpringState = {
  t: number;
  x: number;
  v: number;
  a: number;
  F: number;
  ke: number;
  pe: number;
  E: number;
};

export const omega = (p: SpringParams) => Math.sqrt(p.k / p.m);
export const period = (p: SpringParams) => (2 * Math.PI) / omega(p);
export const totalEnergy = (p: SpringParams) => 0.5 * p.k * p.A * p.A;

export function createSpringState(): SpringState {
  return { t: 0, x: 0, v: 0, a: 0, F: 0, ke: 0, pe: 0, E: 0 };
}

/** Fills `out` with the state at time t (s). */
export function springAt(p: SpringParams, t: number, out: SpringState): SpringState {
  const w = omega(p);
  out.t = t;
  out.x = p.A * Math.cos(w * t); // m
  out.v = -p.A * w * Math.sin(w * t); // m/s
  out.a = -w * w * out.x; // m/s²
  out.F = -p.k * out.x; // N
  out.ke = 0.5 * p.m * out.v * out.v; // J
  out.pe = 0.5 * p.k * out.x * out.x; // J
  out.E = out.ke + out.pe; // J
  return out;
}

/** Static state: block held at displacement x, at rest (used by scroll steps). */
export function springHeld(p: SpringParams, x: number, out: SpringState): SpringState {
  out.x = x;
  out.v = 0;
  out.F = -p.k * x;
  out.a = out.F / p.m;
  out.ke = 0;
  out.pe = 0.5 * p.k * x * x;
  out.E = out.pe;
  return out;
}
