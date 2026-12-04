/**
 * Measuring a distance by timing an echo (NCERT Class 11, Units and Measurement).
 *
 *   d = c t / 2          t = round-trip time of a light pulse      [m]
 *   A clock read to k decimal places has resolution Δt = 10⁻ᵏ s, so the
 *   distance is uncertain by about Δd = c Δt / 2 (half a step either way: ±c Δt / 4).
 *   The result is quoted to the significant figures the time measurement supports.
 *
 * Dimensions are stored as exponents of [M, L, T]; homogeneity means equal exponents.
 */
export const C = 2.998e8; // m/s
export const R_EARTH = 6.371e6; // m

export const TARGETS = {
  moon: { name: "Moon (laser reflector)", d: 3.844e8 },
  satellite: { name: "Geostationary satellite", d: 3.5786e7 },
} as const;
export type TargetId = keyof typeof TARGETS;

export const echoTime = (d: number) => (2 * d) / C;

/** A clock reading: the true time cut to k decimal places, as a string and a number. */
export function readClock(t: number, decimals: number) {
  const text = t.toFixed(decimals);
  return { text, value: Number(text) };
}

/** Significant figures in a decimal string such as "2.56" or "0.2387". */
export function sigFigs(text: string) {
  const digits = text.replace("-", "").replace(".", "").replace(/^0+/, "");
  return Math.max(1, digits.length);
}

/** Round to n significant figures, returned as a string. */
export function toSig(x: number, n: number) {
  if (x === 0) return "0";
  return Number(x.toPrecision(n)).toPrecision(n);
}

export function measure(target: TargetId, decimals: number) {
  const tTrue = echoTime(TARGETS[target].d);
  const reading = readClock(tTrue, decimals);
  const d = (C * reading.value) / 2;
  const n = sigFigs(reading.text);
  const uncertainty = (C * 10 ** -decimals) / 4; // ± half a clock step, one way
  return { tTrue, reading, d, n, quoted: toSig(d, n), uncertainty };
}

// ---- dimensions --------------------------------------------------------------

export type Dim = [number, number, number]; // powers of M, L, T
export const dimMul = (a: Dim, b: Dim): Dim => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const dimPow = (a: Dim, k: number): Dim => [a[0] * k, a[1] * k, a[2] * k];
export const dimEq = (a: Dim, b: Dim) => a.every((x, i) => Math.abs(x - b[i]) < 1e-12);
export const DIM = {
  mass: [1, 0, 0] as Dim,
  length: [0, 1, 0] as Dim,
  time: [0, 0, 1] as Dim,
  velocity: [0, 1, -1] as Dim,
  acceleration: [0, 1, -2] as Dim,
  force: [1, 1, -2] as Dim,
  energy: [1, 2, -2] as Dim,
};
