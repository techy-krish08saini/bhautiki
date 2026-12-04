/**
 * Waves on a stretched string (NCERT Class 11, Waves).
 *
 *   v = √(T/μ)                      wave speed                    [m/s]   T in N, μ in kg/m
 *   fₙ = n v / 2L,  n = 1, 2, 3 …   natural frequencies (both ends fixed)    [Hz]
 *   λₙ = 2L / n                     wavelength of the nth harmonic          [m]
 *
 * Driven at frequency f, each mode n responds like a lightly damped oscillator:
 *   yₙ(x, t) = Aₙ(f) sin(nπx/L) cos(2πf t − φₙ)
 *   Aₙ(f) ∝ 2ζ fₙ f / √((fₙ² − f²)² + (2ζ fₙ f)²)     (1 at resonance, small elsewhere)
 *   tan φₙ = 2ζ fₙ f / (fₙ² − f²)
 * so a large standing wave appears only near f = fₙ.
 *
 * Travelling wave: y = A sin(kx − ωt), k = 2π/λ, ω = 2πf, v = fλ = ω/k.
 */
export const ZETA = 0.012; // damping ratio of each mode
export const MODES = 8;

export type StringParams = {
  f: number; // driving frequency, Hz
  T: number; // tension, N
  L: number; // length, m
  mu: number; // mass per unit length, g/m
};

export const speed = (p: StringParams) => Math.sqrt(p.T / (p.mu / 1000));
export const harmonic = (p: StringParams, n: number) => (n * speed(p)) / (2 * p.L);

/** Response of mode n (0 to 1) and its phase lag. */
export function modeResponse(p: StringParams, n: number) {
  const fn = harmonic(p, n);
  const re = fn * fn - p.f * p.f;
  const im = 2 * ZETA * fn * p.f;
  return { amp: im / Math.hypot(re, im), phase: Math.atan2(im, re) };
}

/** The harmonic closest to the driving frequency, and how close (fraction). */
export function nearest(p: StringParams) {
  const n = Math.max(1, Math.round(p.f / harmonic(p, 1)));
  return { n, off: Math.abs(p.f - harmonic(p, n)) / harmonic(p, n) };
}

/** Displacement (as a fraction of L) at position x ∈ [0, L] and phase θ = 2πft. */
export function displacement(p: StringParams, x: number, theta: number) {
  let y = 0;
  for (let n = 1; n <= MODES; n++) {
    const { amp, phase } = modeResponse(p, n);
    y += ((0.14 / n) * amp) * Math.sin((n * Math.PI * x) / p.L) * Math.cos(theta - phase);
  }
  return y;
}

/** Largest steady amplitude at a frequency (fraction of L), for the resonance curve. */
export function peakAmplitude(p: StringParams) {
  let best = 0;
  for (let n = 1; n <= MODES; n++) best = Math.max(best, (0.14 / n) * modeResponse(p, n).amp);
  return best;
}
