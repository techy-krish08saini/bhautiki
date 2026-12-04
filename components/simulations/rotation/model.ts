/**
 * Rotation (NCERT Class 11, System of Particles and Rotational Motion).
 *
 * Spinning stool: a platform (I₀) carrying two masses m at radius r.
 *   I = I₀ + 2 m r²                                  [kg m²]
 *   τ = I α  while a torque acts                      [N m]
 *   L = I ω  is conserved when no torque acts, so moving the masses in
 *   (smaller I) makes ω larger.  K = ½ I ω² = L² / 2I  rises as I falls.
 *
 * Lever: masses m₁ at d₁ (left) and m₂ at d₂ (right) of a pivot.
 *   Net torque (anticlockwise positive) τ = g (m₁ d₁ − m₂ d₂); balanced when m₁d₁ = m₂d₂.
 *   Centre of mass of the loads: X = (m₂ d₂ − m₁ d₁)/(m₁ + m₂), measured from the pivot.
 */
export const G = 9.8;
export const I0 = 1.5; // kg m², platform and axle

export type StoolParams = { m: number; r: number; torque: number; pushing: boolean };
export type StoolState = { t: number; angle: number; omega: number; r: number };

export const inertia = (m: number, r: number) => I0 + 2 * m * r * r;

export const createStool = (): StoolState => ({ t: 0, angle: 0, omega: 1.5, r: 0.8 });

/**
 * Advance. If the masses have moved (p.r differs from the state's r), the
 * angular momentum is kept: ω_new = I_old ω_old / I_new. A torque adds α = τ/I.
 */
export function stepStool(p: StoolParams, s: StoolState, dt: number) {
  if (p.r !== s.r) {
    const L = inertia(p.m, s.r) * s.omega;
    s.r = p.r;
    s.omega = L / inertia(p.m, s.r);
  }
  const I = inertia(p.m, s.r);
  if (p.pushing) s.omega += (p.torque / I) * dt;
  s.angle += s.omega * dt;
  s.t += dt;
}

export const stoolEnergy = (p: StoolParams, s: StoolState) => {
  const I = inertia(p.m, s.r);
  return { I, L: I * s.omega, K: 0.5 * I * s.omega * s.omega };
};

export type LeverParams = { m1: number; d1: number; m2: number; d2: number };

export const leverTorque = (p: LeverParams) => G * (p.m1 * p.d1 - p.m2 * p.d2);
export const balanced = (p: LeverParams) => Math.abs(p.m1 * p.d1 - p.m2 * p.d2) < 1e-9;
export const centreOfMass = (p: LeverParams) => (p.m2 * p.d2 - p.m1 * p.d1) / (p.m1 + p.m2);

/** Beam angle (rad, anticlockwise) settles under the net torque, limited by stops at ±0.3 rad. */
export function stepLever(p: LeverParams, s: { angle: number; w: number }, dt: number) {
  const I = p.m1 * p.d1 * p.d1 + p.m2 * p.d2 * p.d2 + 2; // loads plus the beam
  const tau = leverTorque(p) * Math.cos(s.angle);
  s.w += (tau / I) * dt;
  s.w *= Math.exp(-1.5 * dt); // the pivot's friction damps the swing
  s.angle += s.w * dt;
  if (Math.abs(s.angle) > 0.3) {
    s.angle = Math.sign(s.angle) * 0.3;
    s.w = 0;
  }
}
