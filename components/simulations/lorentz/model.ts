/**
 * Moving charges and magnetism (SI units).
 *
 * Lorentz force:      F = q(E + v × B)
 * In uniform B:       r = m v⊥ / (|q| B),   T = 2πm / (|q| B),   pitch = v∥ T
 * Velocity selector:  E ⟂ B ⟂ v passes straight through when v = E / B
 * Force on a wire:    F = I L × B
 * Long straight wire: B = μ₀ I / (2π r)       (Ampère: ∮ B·dl = μ₀ I)
 * Parallel wires:     F/L = μ₀ I₁ I₂ / (2π d), attractive for currents in the same direction
 * Loop in a field:    τ = N I A B sin θ
 *
 * Geometry used by the scene and the lab: B along +y (up), the particle starts
 * at the origin moving in the x–y plane at angle θ to B, and E points along −z,
 * so that for θ = 90° the electric and magnetic forces are opposed.
 */

export const QE = 1.602e-19; // C
export const MP = 1.673e-27; // kg (a proton)
export const MU0 = 4 * Math.PI * 1e-7;

export type ParticleParams = {
  /** Speed, in units of 10⁵ m/s */
  v: number;
  /** Angle between v and B, degrees */
  theta: number;
  /** Magnetic field, T */
  B: number;
  /** Electric field, kV/m */
  E: number;
  /** +1 a proton, −1 a negative ion of the same mass */
  sign: number;
};

export type Particle = { t: number; pos: [number, number, number]; vel: [number, number, number] };

export function launch(p: ParticleParams): Particle {
  const v = p.v * 1e5, th = (p.theta * Math.PI) / 180;
  return { t: 0, pos: [0, 0, 0], vel: [v * Math.sin(th), v * Math.cos(th), 0] };
}

const cross = (a: number[], b: number[]): [number, number, number] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * One Boris step: half electric kick, exact-length rotation about B, half kick.
 * It keeps circles closed and the speed fixed in a pure magnetic field.
 */
export function stepParticle(s: Particle, p: ParticleParams, dt: number) {
  const qm = (p.sign * QE) / MP;
  const E = [0, 0, -p.E * 1e3];
  const B = [0, p.B, 0];
  const vm = s.vel.map((v, i) => v + (qm * E[i] * dt) / 2);
  const t = B.map((b) => (qm * b * dt) / 2);
  const t2 = t[0] ** 2 + t[1] ** 2 + t[2] ** 2;
  const vp = cross(vm, t).map((c, i) => vm[i] + c);
  const sv = t.map((x) => (2 * x) / (1 + t2));
  const vplus = cross(vp, sv).map((c, i) => vm[i] + c);
  for (let i = 0; i < 3; i++) {
    s.vel[i] = vplus[i] + (qm * E[i] * dt) / 2;
    s.pos[i] += s.vel[i] * dt;
  }
  s.t += dt;
}

export function force(s: Particle, p: ParticleParams): [number, number, number] {
  const q = p.sign * QE;
  const vxB = cross(s.vel, [0, p.B, 0]);
  return [q * vxB[0], q * vxB[1], q * (vxB[2] - p.E * 1e3)];
}

const vPerp = (p: ParticleParams) => p.v * 1e5 * Math.sin((p.theta * Math.PI) / 180);
const vPar = (p: ParticleParams) => p.v * 1e5 * Math.cos((p.theta * Math.PI) / 180);
/** Radius of the circle (or helix), m. */
export const radius = (p: ParticleParams) => (MP * vPerp(p)) / (QE * p.B);
/** Period of one turn, s. Independent of speed. */
export const period = (p: ParticleParams) => (2 * Math.PI * MP) / (QE * p.B);
/** Distance moved along B in one turn, m. */
export const pitch = (p: ParticleParams) => vPar(p) * period(p);
/** Speed that passes straight through crossed E and B, m/s. */
export const selectorSpeed = (p: ParticleParams) => (p.E * 1e3) / p.B;

/** Field of a long straight wire, T. */
export const wireField = (I: number, r: number) => (MU0 * I) / (2 * Math.PI * r);
/** Force per metre between parallel wires, N/m (positive: attraction). */
export const parallelForce = (I1: number, I2: number, d: number) => (MU0 * I1 * I2) / (2 * Math.PI * d);
/** Torque on a coil of N turns, area A, at angle θ between its normal and B. */
export const loopTorque = (N: number, I: number, A: number, B: number, theta: number) => N * I * A * B * Math.sin(theta);

/** A loop free to turn about an axis ⟂ B: I θ'' = −τ(θ) − c θ'. */
export function stepLoop(s: { th: number; w: number }, tau0: number, inertia: number, damping: number, dt: number) {
  const a = (-tau0 * Math.sin(s.th) - damping * s.w) / inertia;
  s.w += a * dt;
  s.th += s.w * dt;
}
