/**
 * A satellite around the Earth (NCERT Class 11, Gravitation). SI units.
 *
 *   a = −GM r̂ / r²                         Newton's law of gravitation   [m/s²]
 *   v_c = √(GM / r)                         circular orbit speed          [m/s]
 *   v_e = √(2GM / r) = √2 · v_c             escape speed                  [m/s]
 *   ε  = ½v² − GM / r                       energy per kg of satellite    [J/kg]
 *       ε < 0 bound (circle or ellipse), ε ≥ 0 escapes
 *   a  = −GM / 2ε                           semi-major axis (bound)       [m]
 *   T  = 2π √(a³ / GM)                      Kepler's third law            [s]
 *   dA/dt = ½ |r × v| = constant            Kepler's second law
 */
export const GM = 3.986e14; // m³/s², Earth
export const RE = 6.371e6; // m, Earth's radius

export type OrbitParams = {
  r0: number; // start distance, in Earth radii
  phi: number; // start position angle, degrees
  v0: number; // launch speed, km/s
  alpha: number; // launch direction from the local horizontal, degrees (0 = sideways)
};

export type OrbitState = {
  t: number; // s
  x: number;
  y: number; // m
  vx: number;
  vy: number; // m/s
  crashed: boolean;
  escaped: boolean;
};

const rad = (d: number) => (d * Math.PI) / 180;

export const vCircular = (r: number) => Math.sqrt(GM / r);
export const vEscape = (r: number) => Math.sqrt((2 * GM) / r);
export const periodCircular = (r: number) => 2 * Math.PI * Math.sqrt(r ** 3 / GM);

export function initialState(p: OrbitParams): OrbitState {
  const r = p.r0 * RE;
  const ph = rad(p.phi);
  const al = rad(p.alpha);
  const v = p.v0 * 1000;
  // Sideways (tangential) direction, turned outward by alpha.
  const tx = -Math.sin(ph), ty = Math.cos(ph);
  const rx = Math.cos(ph), ry = Math.sin(ph);
  return {
    t: 0,
    x: r * rx,
    y: r * ry,
    vx: v * (tx * Math.cos(al) + rx * Math.sin(al)),
    vy: v * (ty * Math.cos(al) + ry * Math.sin(al)),
    crashed: false,
    escaped: false,
  };
}

export const radius = (s: OrbitState) => Math.hypot(s.x, s.y);
export const speed = (s: OrbitState) => Math.hypot(s.vx, s.vy);
export const energy = (s: OrbitState) => 0.5 * speed(s) ** 2 - GM / radius(s);
export const angularMomentum = (s: OrbitState) => s.x * s.vy - s.y * s.vx; // per kg, m²/s

/** Shape of the orbit from energy and angular momentum. */
export function orbitElements(s: OrbitState) {
  const eps = energy(s);
  const h = angularMomentum(s);
  const e = Math.sqrt(Math.max(0, 1 + (2 * eps * h * h) / (GM * GM)));
  const a = eps < 0 ? -GM / (2 * eps) : Infinity;
  const rp = (h * h) / GM / (1 + e); // closest approach
  const T = eps < 0 ? 2 * Math.PI * Math.sqrt(a ** 3 / GM) : Infinity;
  const kind: "falls" | "circle" | "ellipse" | "escape" =
    rp < RE ? "falls" : eps >= 0 ? "escape" : e < 0.02 ? "circle" : "ellipse";
  return { eps, h, e, a, rp, T, kind };
}

/**
 * Velocity Verlet (symplectic: energy stays bounded over many orbits).
 * Stops at the surface or far away on an escape path.
 */
export function stepOrbit(s: OrbitState, dt: number, maxSub = 1 / 4000) {
  if (s.crashed || s.escaped) return;
  const r0 = radius(s);
  // Smaller steps close to the Earth, where the pull changes fastest.
  const h = Math.min(dt, periodCircular(r0) * maxSub);
  const n = Math.max(1, Math.ceil(dt / h));
  const sub = dt / n;
  for (let i = 0; i < n; i++) {
    let r = radius(s);
    let k = -GM / (r * r * r);
    s.vx += 0.5 * sub * k * s.x;
    s.vy += 0.5 * sub * k * s.y;
    s.x += sub * s.vx;
    s.y += sub * s.vy;
    r = radius(s);
    k = -GM / (r * r * r);
    s.vx += 0.5 * sub * k * s.x;
    s.vy += 0.5 * sub * k * s.y;
    s.t += sub;
    if (r <= RE) {
      // Place it on the surface and stop.
      s.x *= RE / r;
      s.y *= RE / r;
      s.vx = s.vy = 0;
      s.crashed = true;
      return;
    }
    if (r > 40 * RE && energy(s) >= 0) {
      s.escaped = true;
      return;
    }
  }
}

/**
 * The path the satellite will follow from its start: one full orbit, or
 * until it hits the Earth or leaves. Points in Earth radii (x, y pairs).
 */
export function predictPath(p: OrbitParams, maxPoints = 600) {
  const s = initialState(p);
  const el = orbitElements(s);
  const span = Number.isFinite(el.T) ? el.T : periodCircular(p.r0 * RE) * 3;
  const dt = span / maxPoints;
  const pts: number[] = [s.x / RE, s.y / RE];
  for (let i = 0; i < maxPoints && !s.crashed && !s.escaped; i++) {
    stepOrbit(s, dt);
    pts.push(s.x / RE, s.y / RE);
  }
  return pts;
}

/** Area of the fan from the origin over a polyline: ½ Σ (xᵢ yᵢ₊₁ − xᵢ₊₁ yᵢ). */
export function fanArea(pts: number[]) {
  let A = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) A += pts[i] * pts[i + 3] - pts[i + 2] * pts[i + 1];
  return Math.abs(A) / 2;
}

/** Number of equal-time slices drawn for Kepler's second law. */
export const SECTORS = 12;
