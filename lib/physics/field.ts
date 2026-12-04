/**
 * Field lines of point sources. The constant (k or G) is taken as 1, so pass
 * charges in any consistent unit. Shared by the landing page and the field lab.
 */
// ---------------------------------------------------------------------------
// 3. Field lines of point sources (Coulomb / Newton, constant set to 1)
//    E(p) = Σ qᵢ (p − rᵢ) / |p − rᵢ|³
//    A field line is tangent to E everywhere: dp/ds = Ê.
// ---------------------------------------------------------------------------

export type Charge = { x: number; y: number; z: number; q: number };

export function fieldAt(cs: Charge[], x: number, y: number, z: number, out: [number, number, number]) {
  let ex = 0, ey = 0, ez = 0;
  for (const c of cs) {
    const dx = x - c.x, dy = y - c.y, dz = z - c.z;
    const r2 = dx * dx + dy * dy + dz * dz + 1e-9;
    const k = c.q / (r2 * Math.sqrt(r2));
    ex += k * dx;
    ey += k * dy;
    ez += k * dz;
  }
  out[0] = ex;
  out[1] = ey;
  out[2] = ez;
  return out;
}

const tmp: [number, number, number] = [0, 0, 0];

/**
 * Traces one field line from (x, y, z) by midpoint (RK2) steps of fixed arc
 * length ds along Ê. Stops near a sink charge or outside `bound`.
 * Writes points into `out` starting at `offset` (xyz triples); returns count.
 */
export function traceFieldLine(
  cs: Charge[],
  start: [number, number, number],
  out: Float32Array,
  offset: number,
  { ds = 0.06, maxSteps = 220, bound = 9, stopR = 0.12 } = {},
) {
  let [x, y, z] = start;
  let n = 0;
  for (; n < maxSteps; n++) {
    out[offset + n * 3] = x;
    out[offset + n * 3 + 1] = y;
    out[offset + n * 3 + 2] = z;
    fieldAt(cs, x, y, z, tmp);
    let m = Math.hypot(tmp[0], tmp[1], tmp[2]) || 1;
    const mx = x + (tmp[0] / m) * ds * 0.5, my = y + (tmp[1] / m) * ds * 0.5, mz = z + (tmp[2] / m) * ds * 0.5;
    fieldAt(cs, mx, my, mz, tmp);
    m = Math.hypot(tmp[0], tmp[1], tmp[2]) || 1;
    x += (tmp[0] / m) * ds;
    y += (tmp[1] / m) * ds;
    z += (tmp[2] / m) * ds;
    if (x * x + y * y + z * z > bound * bound) {
      n++;
      break;
    }
    let sunk = false;
    for (const c of cs) {
      if (c.q < 0 && (x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2 < stopR * stopR) sunk = true;
    }
    if (sunk) {
      n++;
      break;
    }
  }
  return n;
}

/** Evenly spread unit vectors on a sphere (Fibonacci lattice). */
export function sphereDirections(n: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  const phi = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    out.push([Math.cos(phi * i) * r, y, Math.sin(phi * i) * r]);
  }
  return out;
}

