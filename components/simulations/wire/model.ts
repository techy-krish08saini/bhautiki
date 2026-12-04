/**
 * Stretching a wire (NCERT Class 11, Mechanical Properties of Solids).
 *
 *   stress σ = F / A          strain ε = ΔL / L          [Pa], [no unit]
 *   Hooke's law up to the elastic limit:  σ = Y ε
 *   Beyond it the metal yields and hardens up to its ultimate stress σᵤ,
 *   then thins (necks) and breaks at the fracture strain.
 *   Unloading always follows a line of slope Y, so a wire stretched past its
 *   elastic limit keeps a permanent set ε_p = ε_max − σ_max / Y.
 *
 * Typical values for annealed wires; the curve shape between the labelled
 * points is a smooth fit, not data.
 */
export const MATERIALS = {
  steel: { name: "Steel", Y: 200e9, elastic: 250e6, ultimate: 400e6, uStrain: 0.12, fracture: 0.2 },
  copper: { name: "Copper", Y: 110e9, elastic: 70e6, ultimate: 220e6, uStrain: 0.25, fracture: 0.35 },
  aluminium: { name: "Aluminium", Y: 70e9, elastic: 35e6, ultimate: 90e6, uStrain: 0.15, fracture: 0.25 },
} as const;
export type MaterialId = keyof typeof MATERIALS;

export type WireParams = { material: MaterialId; F: number; d: number; L: number }; // N, mm, m

export const area = (dMm: number) => Math.PI * ((dMm / 1000) / 2) ** 2; // m²

/** Stress (Pa) on the loading curve at strain ε, or NaN past fracture. */
export function stressAt(mat: MaterialId, e: number) {
  const m = MATERIALS[mat];
  const eE = m.elastic / m.Y;
  if (e <= eE) return m.Y * e;
  if (e <= m.uStrain) return m.elastic + (m.ultimate - m.elastic) * Math.sin(((e - eE) / (m.uStrain - eE)) * (Math.PI / 2));
  if (e <= m.fracture) return m.ultimate * (1 - 0.25 * ((e - m.uStrain) / (m.fracture - m.uStrain)) ** 2);
  return NaN;
}

/** Strain on the rising part of the curve for a given stress (bisection). */
export function strainFor(mat: MaterialId, sigma: number) {
  const m = MATERIALS[mat];
  if (sigma <= m.elastic) return sigma / m.Y;
  let lo: number = m.elastic / m.Y;
  let hi: number = m.uStrain;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (stressAt(mat, mid) < sigma) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Memory of the wire: the largest strain it has reached, and whether it broke. */
export type WireState = { maxStrain: number; broken: boolean; strain: number; stress: number };

export const createWire = (): WireState => ({ maxStrain: 0, broken: false, strain: 0, stress: 0 });

/**
 * Apply a load F (N). New territory follows the loading curve; below the
 * largest stress already reached, the wire moves on its elastic line.
 */
export function load(p: WireParams, s: WireState, F: number) {
  const m = MATERIALS[p.material];
  if (s.broken) return s;
  const sigma = F / area(p.d);
  if (sigma > m.ultimate) {
    s.broken = true;
    s.stress = 0;
    s.strain = Math.max(0, s.maxStrain - stressAt(p.material, s.maxStrain) / m.Y);
    return s;
  }
  const sigmaMax = stressAt(p.material, s.maxStrain);
  if (sigma > sigmaMax) {
    s.maxStrain = strainFor(p.material, sigma);
    s.strain = s.maxStrain;
  } else {
    const permanent = s.maxStrain - sigmaMax / m.Y;
    s.strain = permanent + sigma / m.Y;
  }
  s.stress = sigma;
  return s;
}

export const permanentSet = (p: WireParams, s: WireState) =>
  Math.max(0, s.maxStrain - stressAt(p.material, s.maxStrain) / MATERIALS[p.material].Y);

/** Loads (N) at the elastic limit and at breaking, for this wire. */
export const limits = (p: WireParams) => ({
  elastic: MATERIALS[p.material].elastic * area(p.d),
  breaking: MATERIALS[p.material].ultimate * area(p.d),
});
