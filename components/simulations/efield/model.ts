/**
 * Electric field of point charges (NCERT Class 12, Electric Charges and Fields).
 * Positions in cm, charges in nC; results in SI.
 *
 *   E = k Σ qᵢ r̂ᵢ / rᵢ²           k = 1/4πε₀ = 8.99 × 10⁹ N m²/C²     [N/C]
 *   F = q E                                                            [N]
 *   Φ = ∮ E · dA                   flux through a closed surface       [N m²/C]
 *   Gauss's law: Φ = q_enclosed / ε₀,  ε₀ = 8.854 × 10⁻¹² C²/N m²
 *
 * The flux here is computed by summing E · n ΔA over points spread evenly on
 * a sphere, so Gauss's law is checked numerically, not assumed.
 */
import { sphereDirections } from "@/lib/physics/field";

export const K = 8.9875e9; // N m²/C²
export const EPS0 = 8.854e-12; // C²/N m²
const CM = 0.01; // m
const NC = 1e-9; // C

export type PointCharge = { id: string; x: number; y: number; z: number; q: number }; // cm, nC
export type Vec = [number, number, number];

/** Field at a point (cm), in N/C. */
export function fieldAt(charges: PointCharge[], p: Vec, out: Vec = [0, 0, 0]): Vec {
  out[0] = out[1] = out[2] = 0;
  for (const c of charges) {
    const dx = (p[0] - c.x) * CM, dy = (p[1] - c.y) * CM, dz = (p[2] - c.z) * CM;
    const r2 = dx * dx + dy * dy + dz * dz;
    if (r2 < 1e-12) continue;
    const k = (K * c.q * NC) / (r2 * Math.sqrt(r2));
    out[0] += k * dx;
    out[1] += k * dy;
    out[2] += k * dz;
  }
  return out;
}

export const magnitude = (v: Vec) => Math.hypot(v[0], v[1], v[2]);

export type Sphere = { x: number; y: number; z: number; r: number }; // cm

/** Net charge inside a sphere, in nC. */
export const enclosedCharge = (charges: PointCharge[], s: Sphere) =>
  charges.reduce((a, c) => (Math.hypot(c.x - s.x, c.y - s.y, c.z - s.z) < s.r ? a + c.q : a), 0);

/** Gauss's law prediction q_enc / ε₀, in N m²/C. */
export const gaussPrediction = (charges: PointCharge[], s: Sphere) => (enclosedCharge(charges, s) * NC) / EPS0;

const dirCache = new Map<number, Vec[]>();

/** Flux through the sphere, Σ E · n ΔA over n evenly spread points, in N m²/C. */
export function fluxThroughSphere(charges: PointCharge[], s: Sphere, n = 1500) {
  let dirs = dirCache.get(n);
  if (!dirs) dirCache.set(n, (dirs = sphereDirections(n)));
  const dA = (4 * Math.PI * (s.r * CM) ** 2) / n; // m²
  const e: Vec = [0, 0, 0];
  let phi = 0;
  for (const d of dirs) {
    fieldAt(charges, [s.x + d[0] * s.r, s.y + d[1] * s.r, s.z + d[2] * s.r], e);
    phi += (e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) * dA;
  }
  return phi;
}

/** Ready-made arrangements used by the concept steps. */
export function preset(name: string): PointCharge[] {
  const c = (id: string, x: number, q: number, z = 0): PointCharge => ({ id, x, y: 0, z, q });
  switch (name) {
    case "single-":
      return [c("a", 0, -2)];
    case "dipole":
      return [c("a", -3, 2), c("b", 3, -2)];
    case "like":
      return [c("a", -3, 2), c("b", 3, 2)];
    case "unequal":
      return [c("a", -3, 3), c("b", 3, -1)];
    default:
      return [c("a", 0, 2)];
  }
}
