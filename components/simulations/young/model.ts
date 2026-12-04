/**
 * Wave optics.
 *
 * Young's double slit (slit separation d, slit width a, screen distance D):
 *   path difference d·y/D,  phase δ = 2π d y / (λD)
 *   I(y) = 4 I₁ cos²(π d y / λD) · sinc²(π a y / λD)     (two slits, each of intensity I₁)
 *   fringe width β = λD/d
 * One slit alone: I(y) = I₁ sinc²(π a y / λD), first minima at y = ±λD/a
 * Incoherent sources: the cos² term averages to ½, so I = 2 I₁ sinc²(…): no fringes.
 * Huygens and refraction: sin θ₁ / sin θ₂ = v₁ / v₂ = n
 * Malus: I = I₀ cos²θ
 */

export type SlitParams = {
  /** Wavelength, nm */
  lambda: number;
  /** Slit separation, mm */
  d: number;
  /** Screen distance, m */
  D: number;
  /** Slit width, mm */
  a: number;
};

const sinc2 = (x: number) => (Math.abs(x) < 1e-9 ? 1 : (Math.sin(x) / x) ** 2);

/** y in mm on the screen. Returns intensity in units of one slit's central intensity. */
export function intensity(p: SlitParams, y: number, mode: "two" | "one" | "incoherent" = "two") {
  const k = (Math.PI * 1e-3 * 1e-3) / (p.lambda * 1e-9 * p.D); // π·(mm→m)²/(λD), per mm·mm
  const env = sinc2(k * p.a * y);
  if (mode === "one") return env;
  if (mode === "incoherent") return 2 * env;
  return 4 * Math.cos(k * p.d * y) ** 2 * env;
}

/** Fringe width, mm. */
export const fringeWidth = (p: SlitParams) => (p.lambda * 1e-9 * p.D) / (p.d * 1e-3) * 1e3;
/** First minimum of the single-slit envelope, mm. */
export const firstMinimum = (p: SlitParams) => (p.lambda * 1e-9 * p.D) / (p.a * 1e-3) * 1e3;
/** Refraction angle from Huygens' construction (radians). */
export const refract = (theta1: number, n: number) => Math.asin(Math.sin(theta1) / n);
export const malus = (I0: number, theta: number) => I0 * Math.cos(theta) ** 2;
