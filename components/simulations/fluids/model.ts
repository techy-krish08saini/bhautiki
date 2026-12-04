/**
 * Water in a tank and in a pipe (NCERT Class 11, Mechanical Properties of Fluids).
 *
 * Tank, water depth H, standing S above the ground, a hole at depth h:
 *   pressure at depth h:   P = Pₐ + ρ g h                               [Pa]
 *   speed of efflux:       v = √(2 g h)          (Torricelli, from Bernoulli)  [m/s]
 *   the jet then falls from height y₀ = S + H − h as a projectile:
 *   range:                 x = v √(2 y₀ / g) = 2 √(h · y₀)                  [m]
 *
 * Pipe narrowing from area A₁ to A₂ (level, steady flow):
 *   continuity:  A₁ v₁ = A₂ v₂
 *   Bernoulli:   P₂ = P₁ + ½ ρ (v₁² − v₂²)
 */
export const G = 9.8;
export const RHO = 1000; // kg/m³
export const PA = 1.013e5; // Pa

export type TankParams = { H: number; S: number; h1: number; h2: number }; // m

export const pressureAt = (h: number) => PA + RHO * G * h;
export const effluxSpeed = (h: number) => Math.sqrt(2 * G * h);
export const jetRange = (p: TankParams, h: number) => 2 * Math.sqrt(h * (p.S + p.H - h));

/** Position of a drop of water t seconds after leaving the hole at depth h (relative to the hole). */
export function jetAt(h: number, t: number) {
  const v = effluxSpeed(h);
  return { x: v * t, y: -0.5 * G * t * t };
}

/** Time for a drop to reach the ground. */
export const fallTime = (p: TankParams, h: number) => Math.sqrt((2 * (p.S + p.H - h)) / G);

export type PipeParams = { v1: number; ratio: number; P1: number }; // m/s, A₁/A₂, Pa (gauge)

export function pipe(p: PipeParams) {
  const v2 = p.v1 * p.ratio; // continuity
  const P2 = p.P1 + 0.5 * RHO * (p.v1 * p.v1 - v2 * v2); // Bernoulli
  return { v2, P2, h1: p.P1 / (RHO * G), h2: P2 / (RHO * G) };
}
