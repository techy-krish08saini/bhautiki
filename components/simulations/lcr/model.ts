/**
 * Alternating current: a series LCR circuit on a sine source.
 *
 *   v = V₀ sin ωt,     X_L = ωL,   X_C = 1/(ωC),   Z = √(R² + (X_L − X_C)²)
 *   i = I₀ sin(ωt − φ),  I₀ = V₀/Z,  tan φ = (X_L − X_C)/R   (φ > 0: current lags)
 *   v_R = iR (in step with i),  v_L leads i by 90°,  v_C lags i by 90°
 *   resonance: X_L = X_C at f₀ = 1/(2π√(LC)), where Z = R and the current peaks
 *   rms = peak/√2,   average power P = V_rms I_rms cos φ = I_rms² R
 *   ideal transformer: V_s/V_p = N_s/N_p
 *
 * Leaving out L means a plain wire there (X_L = 0); leaving out C means
 * a wire across it too (X_C = 0), so the remaining parts make RL, RC or R.
 */

export type LcrParams = {
  /** Source rms voltage, V */
  V: number;
  /** Frequency, Hz */
  f: number;
  /** Ω */
  R: number;
  /** mH */
  L: number;
  /** µF */
  C: number;
  useL: boolean;
  useC: boolean;
};

export function analyse(p: LcrParams) {
  const w = 2 * Math.PI * p.f;
  const XL = p.useL ? w * p.L * 1e-3 : 0;
  const XC = p.useC ? 1 / (w * p.C * 1e-6) : 0;
  const Z = Math.hypot(p.R, XL - XC);
  const V0 = p.V * Math.SQRT2;
  const I0 = V0 / Z;
  const phi = Math.atan2(XL - XC, p.R);
  return { w, XL, XC, Z, V0, I0, Irms: I0 / Math.SQRT2, phi, power: (p.V * (I0 / Math.SQRT2)) * Math.cos(phi) };
}

export type Instant = { v: number; i: number; vR: number; vL: number; vC: number };

/** Instantaneous values at phase θ = ωt. */
export function instant(p: LcrParams, theta: number, a = analyse(p)): Instant {
  const ph = theta - a.phi;
  const i = a.I0 * Math.sin(ph);
  return {
    v: a.V0 * Math.sin(theta),
    i,
    vR: i * p.R,
    vL: a.I0 * a.XL * Math.sin(ph + Math.PI / 2),
    vC: a.I0 * a.XC * Math.sin(ph - Math.PI / 2),
  };
}

export const resonance = (p: Pick<LcrParams, "L" | "C">) => 1 / (2 * Math.PI * Math.sqrt(p.L * 1e-3 * p.C * 1e-6));
/** Quality factor of the resonance. */
export const qFactor = (p: Pick<LcrParams, "R" | "L" | "C">) => Math.sqrt((p.L * 1e-3) / (p.C * 1e-6)) / p.R;
export const secondaryVoltage = (Vp: number, Np: number, Ns: number) => (Vp * Ns) / Np;
