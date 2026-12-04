/**
 * Nuclei.
 *
 * Mass defect (from atomic masses, so the electrons cancel):
 *     Δm = Z·m(¹H) + N·m_n − M(atom),     binding energy B = Δm c²  (1 u = 931.5 MeV)
 * Size: R = R₀ A^{1/3}, R₀ ≈ 1.2 fm, so the density ≈ 2.3 × 10¹⁷ kg/m³ for every nucleus.
 * The smooth curve of B/A is the semi-empirical (liquid-drop) mass formula:
 *     B = a_V A − a_S A^{2/3} − a_C Z(Z−1)/A^{1/3} − a_A (A−2Z)²/A ± a_P/A^{1/2}
 * Q value of a reaction = (mass before − mass after) c²: positive releases energy.
 */

export const U_MEV = 931.494;
export const M_H = 1.007825; // u, a hydrogen atom
export const M_N = 1.008665; // u, a neutron
export const U_KG = 1.6605e-27;

export type Nuclide = { key: string; name: string; Z: number; A: number; mass: number };

/** Atomic masses, u. */
export const NUCLIDES: Nuclide[] = [
  { key: "H2", name: "²H (deuterium)", Z: 1, A: 2, mass: 2.014102 },
  { key: "H3", name: "³H (tritium)", Z: 1, A: 3, mass: 3.016049 },
  { key: "He4", name: "⁴He", Z: 2, A: 4, mass: 4.002603 },
  { key: "Li7", name: "⁷Li", Z: 3, A: 7, mass: 7.016004 },
  { key: "C12", name: "¹²C", Z: 6, A: 12, mass: 12 },
  { key: "O16", name: "¹⁶O", Z: 8, A: 16, mass: 15.994915 },
  { key: "Fe56", name: "⁵⁶Fe", Z: 26, A: 56, mass: 55.934936 },
  { key: "Kr92", name: "⁹²Kr", Z: 36, A: 92, mass: 91.926173 },
  { key: "Ba141", name: "¹⁴¹Ba", Z: 56, A: 141, mass: 140.914403 },
  { key: "U235", name: "²³⁵U", Z: 92, A: 235, mass: 235.04393 },
  { key: "U238", name: "²³⁸U", Z: 92, A: 238, mass: 238.050788 },
];
export const nuclide = (key: string) => NUCLIDES.find((n) => n.key === key) ?? NUCLIDES[6];

export const massDefect = (n: Nuclide) => n.Z * M_H + (n.A - n.Z) * M_N - n.mass;
export const bindingEnergy = (n: Nuclide) => massDefect(n) * U_MEV;
export const perNucleon = (n: Nuclide) => bindingEnergy(n) / n.A;

/** Nuclear radius, fm. */
export const nuclearRadius = (A: number) => 1.2 * Math.cbrt(A);
/** Nuclear density, kg/m³ (the same for every A). */
export const density = (A: number) => (A * U_KG) / ((4 / 3) * Math.PI * (nuclearRadius(A) * 1e-15) ** 3);

/** Semi-empirical binding energy, MeV. */
export function semf(A: number, Z: number) {
  const aV = 15.8, aS = 18.3, aC = 0.714, aA = 23.2, aP = 12;
  const N = A - Z;
  const pair = Z % 2 === 0 && N % 2 === 0 ? 1 : Z % 2 === 1 && N % 2 === 1 ? -1 : 0;
  return aV * A - aS * A ** (2 / 3) - (aC * Z * (Z - 1)) / Math.cbrt(A) - (aA * (A - 2 * Z) ** 2) / A + (pair * aP) / Math.sqrt(A);
}
/** Most stable Z for mass number A (β-stability line). */
export const stableZ = (A: number) => A / (2 + 0.0153 * A ** (2 / 3));
/** Smooth B/A curve along the stability line, MeV. */
export const curve = (A: number) => {
  const Z = stableZ(A);
  // smooth version: no pairing term, continuous Z
  const aV = 15.8, aS = 18.3, aC = 0.714, aA = 23.2;
  return (aV * A - aS * A ** (2 / 3) - (aC * Z * (Z - 1)) / Math.cbrt(A) - (aA * (A - 2 * Z) ** 2) / A) / A;
};

export type Reaction = "fission" | "fusion";
/** ²³⁵U + n → ¹⁴¹Ba + ⁹²Kr + 3n  and  ²H + ³H → ⁴He + n.  Returns Q in MeV. */
export function qValue(r: Reaction) {
  const m = (k: string) => nuclide(k).mass;
  const before = r === "fission" ? m("U235") + M_N : m("H2") + m("H3");
  const after = r === "fission" ? m("Ba141") + m("Kr92") + 3 * M_N : m("He4") + M_N;
  return (before - after) * U_MEV;
}
