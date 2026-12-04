/**
 * A bar magnet and a coil (NCERT Class 12, Electromagnetic Induction).
 * The magnet is a dipole of moment m on the axis of a coil of N turns, radius a.
 *
 *   Flux through one turn, magnet at distance z on the axis:
 *     Φ(z) = μ₀ m a² / [2 (a² + z²)^{3/2}]                                [Wb]
 *   Faraday:  ε = −N dΦ/dt = −N (dΦ/dz)(dz/dt),
 *     dΦ/dz = −3 μ₀ m a² z / [2 (a² + z²)^{5/2}]                           [Wb/m]
 *   Spinning at the centre (a dynamo): Φ = Φ(0) cos ωt,  ε = N Φ(0) ω sin ωt
 *   Current in the coil:  I = ε / R
 */
export const MU0 = 4 * Math.PI * 1e-7;
export const A = 0.03; // coil radius, m
export const R_COIL = 4; // Ω, coil plus meter
export const Z0 = 0.15; // m, how far the magnet swings either side

export type Motion = "oscillate" | "spin" | "push" | "pull" | "still";

export type CoilParams = {
  N: number; // turns
  m: number; // magnet moment, A m²
  speed: number; // oscillate/push/pull: peak speed in m/s; spin: revolutions per second
  flip: boolean; // reverse the magnet
  motion: Motion;
};

export const fluxAt = (m: number, z: number) => (MU0 * m * A * A) / (2 * (A * A + z * z) ** 1.5);
export const dFluxDz = (m: number, z: number) => (-3 * MU0 * m * A * A * z) / (2 * (A * A + z * z) ** 2.5);

export type CoilState = {
  t: number;
  z: number; // magnet position, m (0 = centre of the coil)
  angle: number; // magnet rotation, rad (spin)
  phi: number; // flux per turn, Wb
  emf: number; // V
  current: number; // A
};

export function createCoilState(): CoilState {
  return { t: 0, z: Z0, angle: 0, phi: 0, emf: 0, current: 0 };
}

/** Exact state at time t (s) for each kind of motion. */
export function coilAt(p: CoilParams, t: number, out: CoilState): CoilState {
  const m = p.flip ? -p.m : p.m;
  out.t = t;
  out.angle = 0;
  let z = Z0, vz = 0;
  if (p.motion === "oscillate") {
    const w = p.speed / Z0; // peak speed = Z0 ω
    z = Z0 * Math.cos(w * t);
    vz = -Z0 * w * Math.sin(w * t);
  } else if (p.motion === "push" || p.motion === "pull") {
    // Move between z = Z0 and the centre at constant speed, then rest, then repeat.
    const travel = Z0 / p.speed;
    const cycle = travel + 1.2;
    const s = t % cycle;
    const frac = Math.min(1, s / travel);
    const moving = s < travel;
    z = p.motion === "push" ? Z0 * (1 - frac) : Z0 * frac;
    vz = moving ? (p.motion === "push" ? -p.speed : p.speed) : 0;
  } else if (p.motion === "spin") {
    const w = 2 * Math.PI * p.speed;
    out.z = 0;
    out.angle = w * t;
    out.phi = fluxAt(m, 0) * Math.cos(w * t);
    out.emf = p.N * fluxAt(m, 0) * w * Math.sin(w * t); // −N dΦ/dt
    out.current = out.emf / R_COIL;
    return out;
  }
  out.z = z;
  out.phi = fluxAt(m, z);
  out.emf = -p.N * dFluxDz(m, z) * vz;
  out.current = out.emf / R_COIL;
  return out;
}

/** Peak EMF for the current settings (for scaling the meter). */
export function peakEmf(p: CoilParams) {
  if (p.motion === "spin") return p.N * fluxAt(p.m, 0) * 2 * Math.PI * p.speed;
  const zPeak = A / 2; // |dΦ/dz| is largest at z = a/2
  return p.N * Math.abs(dFluxDz(p.m, zPeak)) * p.speed;
}
