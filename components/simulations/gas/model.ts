/**
 * An ideal gas as molecules in a box (NCERT Class 11, Kinetic Theory).
 * Simulation units: Boltzmann's constant k = 1, molecule mass m = 1.
 *
 *   Each velocity component is drawn from a normal distribution of variance kT/m,
 *   which gives the Maxwell speed distribution and ⟨½ m v²⟩ = 3/2 kT.
 *   Pressure is MEASURED as momentum delivered to the walls per unit area per unit time:
 *     each bounce off a wall gives 2 m |vₙ|.
 *   Kinetic theory predicts  P = N k T / V  and  v_rms = √(3kT/m).
 *   Molecules do not collide with each other (an ideal gas).
 */
export type GasParams = { N: number; T: number; side: number };

export type Gas = {
  n: number;
  side: number;
  pos: Float64Array;
  vel: Float64Array;
  impulse: number; // momentum delivered to the walls in the current window
  window: number; // length of the window, in time
  pressure: number; // last measured pressure
  T: number;
};

/** Seeded random numbers, so a run can be repeated. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

export function createGas(p: GasParams, seed = 1): Gas {
  const r = rng(seed);
  const pos = new Float64Array(p.N * 3);
  const vel = new Float64Array(p.N * 3);
  const sd = Math.sqrt(p.T); // √(kT/m)
  for (let i = 0; i < p.N * 3; i++) {
    pos[i] = (r() - 0.5) * p.side;
    vel[i] = gauss(r) * sd;
  }
  return { n: p.N, side: p.side, pos, vel, impulse: 0, window: 0, pressure: 0, T: p.T };
}

/** Change temperature by rescaling every velocity by √(T_new / T_old). */
export function setTemperature(g: Gas, T: number) {
  const k = Math.sqrt(T / g.T);
  for (let i = 0; i < g.vel.length; i++) g.vel[i] *= k;
  g.T = T;
}

/** Change the box size; molecules stay at the same fraction of the box. */
export function setSide(g: Gas, side: number) {
  const k = side / g.side;
  for (let i = 0; i < g.pos.length; i++) g.pos[i] *= k;
  g.side = side;
}

/** Advance by dt. Bounces off the walls are counted toward the pressure. */
export function stepGas(g: Gas, dt: number, measureEvery = 2) {
  const h = g.side / 2;
  for (let i = 0; i < g.n * 3; i++) {
    let x = g.pos[i] + g.vel[i] * dt;
    if (x > h) {
      x = 2 * h - x;
      g.impulse += 2 * Math.abs(g.vel[i]);
      g.vel[i] = -g.vel[i];
    } else if (x < -h) {
      x = -2 * h - x;
      g.impulse += 2 * Math.abs(g.vel[i]);
      g.vel[i] = -g.vel[i];
    }
    g.pos[i] = x;
  }
  g.window += dt;
  if (g.window >= measureEvery) {
    g.pressure = g.impulse / (6 * g.side * g.side * g.window); // six walls
    g.impulse = 0;
    g.window = 0;
  }
}

export const idealPressure = (p: GasParams) => (p.N * p.T) / p.side ** 3;

export function speeds(g: Gas) {
  const out = new Float64Array(g.n);
  for (let i = 0; i < g.n; i++) out[i] = Math.hypot(g.vel[i * 3], g.vel[i * 3 + 1], g.vel[i * 3 + 2]);
  return out;
}

export function rmsSpeed(g: Gas) {
  let s = 0;
  for (let i = 0; i < g.vel.length; i++) s += g.vel[i] * g.vel[i];
  return Math.sqrt(s / g.n);
}

/** Maxwell speed distribution (probability density) at speed v, temperature T. */
export const maxwell = (v: number, T: number) => 4 * Math.PI * (1 / (2 * Math.PI * T)) ** 1.5 * v * v * Math.exp(-(v * v) / (2 * T));

/** The gas's actual temperature from its molecules: kT = ⟨m v²⟩ / 3. */
export function kineticTemperature(g: Gas) {
  let s = 0;
  for (let i = 0; i < g.vel.length; i++) s += g.vel[i] * g.vel[i];
  return s / (3 * g.n);
}
