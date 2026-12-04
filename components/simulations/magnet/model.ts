/**
 * Magnetism and matter. Everything lies in the horizontal (x, z) plane of a table.
 *
 * Bar magnet: two poles ±q_m at its ends, B = q_m r̂ / r² from each (μ₀/4π = 1,
 * "simulation units"). Far away this is a dipole of moment m = q_m L:
 *     on the axis B = 2m/r³,  on the equator B = m/r³.
 * Inside the bar the field runs from S back to N, so every field line is closed.
 *
 * A sphere of permeability μ_r in a nearly uniform field B₀ (exact for uniform B₀):
 *     inside   B = 3μ_r/(μ_r + 2) · B₀              (uniform)
 *     outside  B₀ + the field of a dipole m = a³ (μ_r − 1)/(μ_r + 2) · B₀
 * Ferromagnets (μ_r ≫ 1) pull field lines in; diamagnets (μ_r < 1) push them out.
 *
 * A needle of moment m in a field B:  I θ'' = −mB sin θ  (period 2π√(I/mB) for small swings)
 * Earth (a dipole): at magnetic latitude λ the dip δ satisfies tan δ = 2 tan λ.
 */

export type Magnet = { x: number; z: number; angle: number; L: number; qm: number };
export type SampleKind = "none" | "dia" | "para" | "ferro";
export type Sample = { kind: SampleKind; x: number; z: number; a: number };
export type Env = { magnet: Magnet; earth: number; sample: Sample };

/**
 * Relative permeabilities. Dia- and paramagnetic values are exaggerated
 * (real ones differ from 1 by about 10⁻⁵) so that the effect can be seen.
 */
export const MU_R: Record<SampleKind, number> = { none: 1, dia: 0.4, para: 1.8, ferro: 1000 };

export function poles(m: Magnet) {
  const ux = Math.cos(m.angle), uz = Math.sin(m.angle);
  return {
    N: { x: m.x + (ux * m.L) / 2, z: m.z + (uz * m.L) / 2 },
    S: { x: m.x - (ux * m.L) / 2, z: m.z - (uz * m.L) / 2 },
  };
}

/** Field of the magnet (and the Earth's horizontal field along +x) at (x, z). */
export function appliedField(env: Pick<Env, "magnet" | "earth">, x: number, z: number, out: [number, number]) {
  const { N, S } = poles(env.magnet);
  let bx = env.earth, bz = 0;
  for (const [p, q] of [[N, env.magnet.qm], [S, -env.magnet.qm]] as const) {
    const dx = x - p.x, dz = z - p.z;
    const r2 = dx * dx + dz * dz + 1e-6;
    const k = q / (r2 * Math.sqrt(r2));
    bx += k * dx;
    bz += k * dz;
  }
  out[0] = bx;
  out[1] = bz;
  return out;
}

const tmp: [number, number] = [0, 0];

/** The total field, including the magnetised sample. */
export function fieldAt(env: Env, x: number, z: number, out: [number, number]) {
  appliedField(env, x, z, out);
  const s = env.sample;
  if (s.kind === "none") return out;
  const mu = MU_R[s.kind];
  const [b0x, b0z] = appliedField(env, s.x, s.z, tmp);
  const dx = x - s.x, dz = z - s.z;
  const r2 = dx * dx + dz * dz;
  if (r2 < s.a * s.a) {
    const f = (3 * mu) / (mu + 2);
    out[0] = f * b0x;
    out[1] = f * b0z;
    return out;
  }
  const k = (s.a ** 3 * (mu - 1)) / (mu + 2);
  const mx = k * b0x, mz = k * b0z;
  const r = Math.sqrt(r2);
  const nx = dx / r, nz = dz / r;
  const mdotn = mx * nx + mz * nz;
  out[0] += (3 * mdotn * nx - mx) / (r2 * r);
  out[1] += (3 * mdotn * nz - mz) / (r2 * r);
  return out;
}

/**
 * Trace a field line from (x, z) along B by midpoint steps. Stops at the S pole
 * or the edge. Writes (x, z) pairs into `out`; returns the number of points.
 */
export function traceLine(env: Env, x: number, z: number, out: Float32Array, { ds = 0.03, max = 400, bound = 2.4 } = {}) {
  const { S } = poles(env.magnet);
  const f: [number, number] = [0, 0];
  let n = 0;
  for (; n < max; n++) {
    out[n * 2] = x;
    out[n * 2 + 1] = z;
    fieldAt(env, x, z, f);
    let m = Math.hypot(f[0], f[1]) || 1;
    const mx = x + (f[0] / m) * ds * 0.5, mz = z + (f[1] / m) * ds * 0.5;
    fieldAt(env, mx, mz, f);
    m = Math.hypot(f[0], f[1]) || 1;
    x += (f[0] / m) * ds;
    z += (f[1] / m) * ds;
    if (Math.abs(x) > bound || Math.abs(z) > bound * 0.75 || (x - S.x) ** 2 + (z - S.z) ** 2 < 0.004) {
      n++;
      break;
    }
  }
  return n;
}

/** Dip angle at magnetic latitude λ (radians). */
export const dipAngle = (lat: number) => Math.atan(2 * Math.tan(lat));

/** A needle released in a uniform field: θ measured from B. */
export function stepNeedle(s: { th: number; w: number }, mB: number, inertia: number, damping: number, dt: number) {
  s.w += ((-mB * Math.sin(s.th) - damping * s.w) / inertia) * dt;
  s.th += s.w * dt;
}
export const needlePeriod = (mB: number, inertia: number) => 2 * Math.PI * Math.sqrt(inertia / mB);
