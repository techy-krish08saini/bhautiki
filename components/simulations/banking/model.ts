/**
 * A car on a banked curve (NCERT Class 11, Laws of Motion).
 * Per unit mass (m cancels), with friction f measured down the slope:
 *
 *   vertical:    N cosθ − f sinθ = g
 *   horizontal:  N sinθ + f cosθ = v²/r          (net force toward the centre)
 *   ⇒  N = g cosθ + (v²/r) sinθ,   f = (v²/r) cosθ − g sinθ        [m/s² per kg]
 *
 *   No friction needed at  v₀ = √(r g tanθ)
 *   Limits with friction μ: v_max = √(r g (μ + tanθ)/(1 − μ tanθ)),  v_min = √(r g (tanθ − μ)/(1 + μ tanθ))
 *
 * The car holds its line if |f| ≤ μN. Otherwise it slips: friction is at its
 * limit and the largest inward acceleration the road can give is constant,
 * a_in = g (μ + tanθ)/(1 − μ tanθ) when sliding out, g (tanθ − μ)/(1 + μ tanθ) when sliding in.
 */
export const G = 9.8;

export type BankParams = {
  v: number; // m/s
  r: number; // m
  theta: number; // degrees
  mu: number; // coefficient of static friction
};

export type Verdict = "holds" | "slides-out" | "slides-in";

const rad = (d: number) => (d * Math.PI) / 180;

export function analyse(p: BankParams) {
  const th = rad(p.theta);
  const ac = (p.v * p.v) / p.r; // required centripetal acceleration
  const n = G * Math.cos(th) + ac * Math.sin(th);
  const f = ac * Math.cos(th) - G * Math.sin(th);
  const t = Math.tan(th);
  const v0 = Math.sqrt(p.r * G * t);
  const vmax = p.mu * t >= 1 ? Infinity : Math.sqrt((p.r * G * (p.mu + t)) / (1 - p.mu * t));
  const vmin = t <= p.mu ? 0 : Math.sqrt((p.r * G * (t - p.mu)) / (1 + p.mu * t));
  const verdict: Verdict = Math.abs(f) <= p.mu * n + 1e-12 ? "holds" : f > 0 ? "slides-out" : "slides-in";
  // Inward acceleration while slipping (friction at its limit, opposing the slip).
  const aIn =
    verdict === "slides-out"
      ? p.mu * t >= 1
        ? ac
        : (G * (p.mu + t)) / (1 - p.mu * t)
      : verdict === "slides-in"
        ? (G * (t - p.mu)) / (1 + p.mu * t)
        : ac;
  return { ac, n, f, v0, vmax, vmin, verdict, aIn, fmax: p.mu * n };
}

/** Horizontal-plane state of the car: position (m) and velocity (m/s). */
export type CarState = { x: number; z: number; vx: number; vz: number; t: number; off: boolean };

export function startState(p: BankParams): CarState {
  return { x: p.r, z: 0, vx: 0, vz: -p.v, t: 0, off: false };
}

/**
 * Advance the car. Holding: exact circle of radius r. Slipping: acceleration of
 * constant size aIn toward the axis (velocity Verlet), until it leaves the
 * road (more than 15 % of r from the centre line).
 */
export function step(p: BankParams, s: CarState, dt: number) {
  if (s.off) return;
  const a = analyse(p);
  s.t += dt;
  if (a.verdict === "holds") {
    const w = p.v / p.r;
    const phi = -w * s.t;
    s.x = p.r * Math.cos(phi);
    s.z = p.r * Math.sin(phi);
    s.vx = p.v * Math.sin(phi); // d/dt of r cos(−ωt)
    s.vz = -p.v * Math.cos(phi); // d/dt of r sin(−ωt)
    return;
  }
  const n = 8;
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    let rr = Math.hypot(s.x, s.z);
    s.vx += 0.5 * h * (-a.aIn * s.x) / rr;
    s.vz += 0.5 * h * (-a.aIn * s.z) / rr;
    s.x += h * s.vx;
    s.z += h * s.vz;
    rr = Math.hypot(s.x, s.z);
    s.vx += 0.5 * h * (-a.aIn * s.x) / rr;
    s.vz += 0.5 * h * (-a.aIn * s.z) / rr;
    if (Math.abs(rr - p.r) > 0.15 * p.r) {
      s.off = true;
      return;
    }
  }
}
