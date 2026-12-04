/**
 * Physics for the landing sequence. Everything here is computed from the
 * governing equation, not keyframed.
 */

// ---------------------------------------------------------------------------
// 1. Simple pendulum, WITHOUT the small-angle approximation
//    θ'' = −(g/L) sin θ          θ in rad, g in m/s², L in m
//    Small-angle period: T₀ = 2π√(L/g)  [s]
// ---------------------------------------------------------------------------

export const g = 9.8; // m/s²

export type Pendulum = {
  th: number; // rad
  om: number; // rad/s
  t: number; // s
  lastPeak: number; // time of the last θ maximum, s
  period: number; // measured period, s (0 until measured)
};

export const smallAnglePeriod = (L: number) => 2 * Math.PI * Math.sqrt(L / g);

/** Series for the exact period: T ≈ T₀ (1 + θ₀²/16 + 11θ₀⁴/3072). */
export const largeAnglePeriod = (L: number, th0: number) =>
  smallAnglePeriod(L) * (1 + (th0 * th0) / 16 + (11 * th0 ** 4) / 3072);

export function createPendulum(th0: number): Pendulum {
  return { th: th0, om: 0, t: 0, lastPeak: 0, period: 0 };
}

/** One RK4 step of θ'' = −(g/L) sin θ. Measures the period at each θ maximum. */
export function stepPendulum(s: Pendulum, L: number, dt: number) {
  const w2 = g / L;
  const f = (th: number) => -w2 * Math.sin(th);
  const k1t = s.om, k1o = f(s.th);
  const k2t = s.om + (dt / 2) * k1o, k2o = f(s.th + (dt / 2) * k1t);
  const k3t = s.om + (dt / 2) * k2o, k3o = f(s.th + (dt / 2) * k2t);
  const k4t = s.om + dt * k3o, k4o = f(s.th + dt * k3t);
  const prevOm = s.om;
  s.th += (dt / 6) * (k1t + 2 * k2t + 2 * k3t + k4t);
  s.om += (dt / 6) * (k1o + 2 * k2o + 2 * k3o + k4o);
  s.t += dt;
  // θ is at a maximum where ω crosses zero going negative. Interpolate the crossing time.
  if (prevOm > 0 && s.om <= 0) {
    const tc = s.t - dt + dt * (prevOm / (prevOm - s.om));
    if (s.lastPeak > 0) s.period = tc - s.lastPeak;
    s.lastPeak = tc;
  }
}

/** Change amplitude smoothly by scaling the state (keeps the phase). */
export function rescaleAmplitude(s: Pendulum, L: number, th0: number) {
  const w = Math.sqrt(g / L);
  const cur = Math.hypot(s.th, s.om / w);
  if (cur < 1e-6) {
    s.th = th0;
    s.om = 0;
    return;
  }
  const k = th0 / cur;
  s.th *= k;
  s.om *= k;
}

// ---------------------------------------------------------------------------
// 2. Orbit under an inverse-square pull (scene units)
//    r'' = −GM r̂ / r²     Kepler III: T = 2π √(a³/GM)
//    Areal velocity dA/dt = ½ |r × v| is constant (Kepler II).
// ---------------------------------------------------------------------------

export type Body = { x: number; y: number; vx: number; vy: number };

export const keplerPeriod = (a: number, GM: number) => 2 * Math.PI * Math.sqrt((a * a * a) / GM);

/** Start at aphelion, directly below the centre (where a pendulum bob hangs). */
export function orbitAtAphelion(a: number, e: number, GM: number): Body {
  const ra = a * (1 + e);
  const va = Math.sqrt((GM * (1 - e)) / ra); // vis-viva at aphelion
  return { x: 0, y: -ra, vx: va, vy: 0 };
}

/** Velocity Verlet with substeps. Symplectic, so the orbit does not drift. */
export function stepOrbit(b: Body, GM: number, dt: number, substeps = 8) {
  const h = dt / substeps;
  for (let i = 0; i < substeps; i++) {
    let r = Math.hypot(b.x, b.y);
    let k = -GM / (r * r * r);
    b.vx += 0.5 * h * k * b.x;
    b.vy += 0.5 * h * k * b.y;
    b.x += h * b.vx;
    b.y += h * b.vy;
    r = Math.hypot(b.x, b.y);
    k = -GM / (r * r * r);
    b.vx += 0.5 * h * k * b.x;
    b.vy += 0.5 * h * k * b.y;
  }
}

/** Area of the fan from the origin over a polyline: ½ Σ (xᵢ yᵢ₊₁ − xᵢ₊₁ yᵢ). */
export function fanArea(pts: number[]) {
  let A = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) A += pts[i] * pts[i + 3] - pts[i + 2] * pts[i + 1];
  return Math.abs(A) / 2;
}

// 3. Field lines: see lib/physics/field.ts (shared with the electric-field lab)
export { fieldAt, traceFieldLine, sphereDirections, type Charge } from "@/lib/physics/field";

// ---------------------------------------------------------------------------
// 4. Radiation from an oscillating charge, along the direction of travel x
//    Charge: y_q(t) = A sin ωt  →  acceleration a(t) = −Aω² sin ωt
//    Radiated field ∝ −a(t − x/c) (retarded time), zero before the wavefront:
//      E_y(x, t) = E₀ sin(ω (t − x/c))   for x < c t,     B_z = E_y / c
// ---------------------------------------------------------------------------

export function radiatedE(x: number, t: number, omega: number, c: number) {
  const tr = t - x / c; // retarded time
  return tr < 0 ? 0 : Math.sin(omega * tr);
}
