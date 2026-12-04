/**
 * Atoms.
 *
 * Rutherford scattering: an alpha particle (charge 2e, kinetic energy K) aimed
 * at a nucleus (charge Ze) with impact parameter b. Head on it stops at
 *     d₀ = k(2e)(Ze)/K,
 * and in general it is deflected by θ with tan(θ/2) = d₀/(2b).
 * Lengths in units of d₀ and speed v₀ = 1: acceleration = ½ r̂ / r².
 *
 * Bohr model of hydrogen:
 *     L = n h/2π,  r_n = 0.0529 n² nm,  E_n = −13.6/n² eV,  v_n = 2.19×10⁶/n m/s
 *     a jump from n₂ to n₁ emits a photon of hν = E_{n₂} − E_{n₁}: λ = 1239.84/ΔE nm
 *     series: ending on n = 1 Lyman (UV), 2 Balmer (visible), 3 Paschen (IR), 4 Brackett, 5 Pfund
 *
 * Classical collapse: a radiating electron spirals in with r³ = r₀³ − 4r_e²c·t,
 * so it would reach the nucleus after a₀³/(4r_e²c) ≈ 1.6 × 10⁻¹¹ s.
 */

import { HC_EV_NM } from "@/lib/physics/light";

export const RYDBERG_EV = 13.6;
export const A0_NM = 0.0529;

export const energy = (n: number) => -RYDBERG_EV / (n * n);
export const radius = (n: number) => A0_NM * n * n;
export const speed = (n: number) => 2.19e6 / n;

export const SERIES = ["", "Lyman", "Balmer", "Paschen", "Brackett", "Pfund"];
export const seriesName = (lower: number) => SERIES[lower] ?? `ending on n = ${lower}`;

/** Photon emitted when the electron drops from `upper` to `lower`. */
export function transition(upper: number, lower: number) {
  const dE = energy(upper) - energy(lower);
  const lambda = HC_EV_NM / dE;
  return { dE, lambda, series: seriesName(lower), band: lambda < 380 ? "ultraviolet" : lambda > 750 ? "infrared" : "visible" };
}

/** Closest approach head on, fm, for alpha energy K (MeV) and nuclear charge Z. ke² = 1.44 MeV fm. */
export const closestApproach = (K: number, Z: number) => (1.44 * 2 * Z) / K;
/** Deflection angle (radians) for impact parameter b (in units of d₀). */
export const deflection = (b: number) => 2 * Math.atan(1 / (2 * Math.abs(b)));

/** Path of an alpha particle with impact parameter b (units of d₀), from x = −L to |r| > L. */
export function trajectory(b: number, L = 22, dt = 0.01) {
  let x = -L, y = b, vx = 1, vy = 0;
  const pts: [number, number][] = [[x, y]];
  for (let i = 0; i < 20000; i++) {
    const r2 = x * x + y * y, r = Math.sqrt(r2);
    const a = 0.5 / r2;
    // velocity Verlet
    const ax = (a * x) / r, ay = (a * y) / r;
    vx += ax * dt * 0.5;
    vy += ay * dt * 0.5;
    x += vx * dt;
    y += vy * dt;
    const r2b = x * x + y * y, rb = Math.sqrt(r2b), ab = 0.5 / r2b;
    vx += ((ab * x) / rb) * dt * 0.5;
    vy += ((ab * y) / rb) * dt * 0.5;
    if (i % 4 === 0) pts.push([x, y]);
    if (r2b > L * L * 1.05 && x * vx + y * vy > 0) break;
  }
  return { pts, angle: Math.atan2(vy, vx) };
}

/** Classical collapse time of a hydrogen atom, s. */
export const collapseTime = () => {
  const re = 2.818e-15, c = 2.998e8, a0 = 0.0529e-9;
  return a0 ** 3 / (4 * re * re * c);
};
