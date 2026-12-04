/**
 * Current electricity.
 *
 * Circuits are solved by nodal analysis (Kirchhoff's junction rule at every
 * node, with Ohm's law in every branch). A branch from node a to node b with
 * resistance R and an emf ε pushing from a to b carries
 *     I = (V_a − V_b + ε) / R        (positive: conventional current a → b)
 * Node 0 is earthed (V = 0).
 *
 * Drift (free-electron model): between collisions an electron accelerates at
 * a = eE/m; collisions, on average τ apart, randomise its velocity. The mean
 * velocity it keeps is the drift velocity v_d = aτ, tiny next to its random speed.
 */

export type Branch = { id: string; a: number; b: number; R: number; emf?: number };

/** Solve a resistor network. Returns node voltages and branch currents (A, a → b). */
export function solve(nodes: number, branches: Branch[]) {
  const n = nodes - 1; // unknowns: V1 … V(nodes−1)
  const G = Array.from({ length: n }, () => new Array(n + 1).fill(0)); // augmented matrix
  const add = (row: number, col: number, v: number) => {
    if (row > 0 && col > 0) G[row - 1][col - 1] += v;
  };
  const rhs = (row: number, v: number) => {
    if (row > 0) G[row - 1][n] += v;
  };
  for (const br of branches) {
    const g = 1 / br.R, e = br.emf ?? 0;
    // KCL, current leaving each node = 0:  I = g(Va − Vb) + g·e leaves a, enters b
    add(br.a, br.a, g);
    add(br.a, br.b, -g);
    rhs(br.a, -g * e);
    add(br.b, br.b, g);
    add(br.b, br.a, -g);
    rhs(br.b, g * e);
  }
  // Gaussian elimination with partial pivoting
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(G[r][c]) > Math.abs(G[piv][c])) piv = r;
    [G[c], G[piv]] = [G[piv], G[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = G[r][c] / G[c][c];
      for (let k = c; k <= n; k++) G[r][k] -= f * G[c][k];
    }
  }
  const V = [0, ...G.map((row, i) => row[n] / row[i])];
  const I: Record<string, number> = {};
  for (const br of branches) I[br.id] = (V[br.a] - V[br.b] + (br.emf ?? 0)) / br.R;
  return { V, I };
}

export type CircuitKind = "single" | "parallel" | "bridge";
export type CircuitParams = {
  /** Cell emf, V */
  eps: number;
  /** Internal resistance, Ω */
  r: number;
  R1: number;
  R2: number;
  R3: number;
  R4: number;
};
/** Galvanometer resistance in the bridge, Ω */
export const RG = 50;

/** The branches of each circuit. Bridge: P = R1, Q = R2, R = R3, S = R4. */
export function network(kind: CircuitKind, p: CircuitParams): { nodes: number; branches: Branch[] } {
  const r = Math.max(p.r, 1e-6);
  if (kind === "single")
    return { nodes: 2, branches: [{ id: "cell", a: 0, b: 1, R: r, emf: p.eps }, { id: "R1", a: 1, b: 0, R: p.R1 }] };
  if (kind === "parallel")
    return {
      nodes: 3,
      branches: [
        { id: "cell", a: 0, b: 1, R: r, emf: p.eps },
        { id: "R1", a: 1, b: 2, R: p.R1 },
        { id: "R2", a: 2, b: 0, R: p.R2 },
        { id: "R3", a: 2, b: 0, R: p.R3 },
      ],
    };
  // Bridge: A = 1, B = 2, C = 0, D = 3
  return {
    nodes: 4,
    branches: [
      { id: "cell", a: 0, b: 1, R: r, emf: p.eps },
      { id: "R1", a: 1, b: 2, R: p.R1 },
      { id: "R2", a: 2, b: 0, R: p.R2 },
      { id: "R3", a: 1, b: 3, R: p.R3 },
      { id: "R4", a: 3, b: 0, R: p.R4 },
      { id: "G", a: 2, b: 3, R: RG },
    ],
  };
}

export function solveCircuit(kind: CircuitKind, p: CircuitParams) {
  const net = network(kind, p);
  const { V, I } = solve(net.nodes, net.branches);
  const Icell = I.cell;
  return { V, I, Icell, terminal: p.eps - Icell * p.r };
}

/** The S that balances a bridge: P/Q = R/S. */
export const balancedS = (p: CircuitParams) => (p.R2 * p.R3) / p.R1;

/** Resistance of a wire: R = ρL/A. */
export const wireResistance = (rho: number, L: number, A: number) => (rho * L) / A;

// ---------------------------------------------------------------------------
// Drift
// ---------------------------------------------------------------------------

export type Electrons = { n: number; pos: Float32Array; vel: Float32Array; free: Float32Array; seed: number };
export type DriftParams = {
  /** Acceleration from the field (sim units), along +x */
  a: number;
  /** Mean time between collisions, s */
  tau: number;
  /** Random (thermal) speed */
  vth: number;
  /** Wire half-length and radius */
  half: number;
  radius: number;
};

function rand(e: Electrons) {
  // mulberry32
  let t = (e.seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function randomVelocity(e: Electrons, i: number, vth: number) {
  const z = 2 * rand(e) - 1, ph = 2 * Math.PI * rand(e), s = Math.sqrt(1 - z * z);
  e.vel[i * 3] = vth * s * Math.cos(ph);
  e.vel[i * 3 + 1] = vth * s * Math.sin(ph);
  e.vel[i * 3 + 2] = vth * z;
}

export function createElectrons(n: number, p: DriftParams, seed = 1): Electrons {
  const e: Electrons = { n, pos: new Float32Array(n * 3), vel: new Float32Array(n * 3), free: new Float32Array(n), seed };
  for (let i = 0; i < n; i++) {
    const r = p.radius * Math.sqrt(rand(e)), th = 2 * Math.PI * rand(e);
    e.pos[i * 3] = (2 * rand(e) - 1) * p.half;
    e.pos[i * 3 + 1] = r * Math.cos(th);
    e.pos[i * 3 + 2] = r * Math.sin(th);
    randomVelocity(e, i, p.vth);
    e.free[i] = -p.tau * Math.log(1 - rand(e));
  }
  return e;
}

export function stepElectrons(e: Electrons, p: DriftParams, dt: number) {
  for (let i = 0; i < e.n; i++) {
    const k = i * 3;
    e.vel[k] += p.a * dt;
    e.pos[k] += e.vel[k] * dt;
    e.pos[k + 1] += e.vel[k + 1] * dt;
    e.pos[k + 2] += e.vel[k + 2] * dt;
    // The wire continues beyond the view: wrap along it, bounce off its surface.
    if (e.pos[k] > p.half) e.pos[k] -= 2 * p.half;
    if (e.pos[k] < -p.half) e.pos[k] += 2 * p.half;
    const rr = Math.hypot(e.pos[k + 1], e.pos[k + 2]);
    if (rr > p.radius) {
      const nx = e.pos[k + 1] / rr, ny = e.pos[k + 2] / rr;
      const vn = e.vel[k + 1] * nx + e.vel[k + 2] * ny;
      if (vn > 0) {
        e.vel[k + 1] -= 2 * vn * nx;
        e.vel[k + 2] -= 2 * vn * ny;
      }
    }
    e.free[i] -= dt;
    if (e.free[i] <= 0) {
      randomVelocity(e, i, p.vth); // a collision with the lattice
      e.free[i] = -p.tau * Math.log(1 - rand(e));
    }
  }
}

export function meanVx(e: Electrons) {
  let s = 0;
  for (let i = 0; i < e.n; i++) s += e.vel[i * 3];
  return s / e.n;
}
