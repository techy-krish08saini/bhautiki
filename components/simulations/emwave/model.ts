/**
 * Electromagnetic waves.
 *
 *   c = 1/√(μ₀ε₀)                      the speed follows from two constants
 *   λ = c/f,   B₀ = E₀/c                E ⟂ B ⟂ direction of travel
 *   E = E₀ sin(kx − ωt) ŷ,  B = B₀ sin(kx − ωt) ẑ   (in step)
 *   intensity I = ½ c ε₀ E₀²            photon energy E = hf
 *   displacement current I_d = ε₀ dΦ_E/dt; between the plates of a charging
 *   capacitor it equals the conduction current in the wires.
 */

import { BANDS, C_LIGHT, H, EV } from "@/lib/physics/light";

export const MU0 = 4 * Math.PI * 1e-7;
export const EPS0 = 8.854e-12;

export const speedFromConstants = () => 1 / Math.sqrt(MU0 * EPS0);
export const wavelength = (f: number) => C_LIGHT / f;
export const bFromE = (E0: number) => E0 / C_LIGHT;
export const intensity = (E0: number) => 0.5 * C_LIGHT * EPS0 * E0 * E0;
export const photonEnergyEv = (f: number) => (H * f) / EV;

/** Field values at position x (m) and time t (s). */
export function fieldsAt(E0: number, f: number, x: number, t: number) {
  const k = (2 * Math.PI) / wavelength(f), w = 2 * Math.PI * f;
  const s = Math.sin(k * x - w * t);
  return { E: E0 * s, B: bFromE(E0) * s };
}

/**
 * A capacitor (plate area A, m²) charged by a current I. The field between
 * the plates is E = Q/(ε₀A), so the displacement current is ε₀ A dE/dt = dQ/dt = I.
 */
export function displacementCurrent(I: number, A: number, dt = 1e-6) {
  const dE = (I * dt) / (EPS0 * A);
  return (EPS0 * A * dE) / dt;
}

/** Position (0–1) of a wavelength on a log scale from 1 pm to 1 km, for the spectrum strip. */
export const LOG_MIN = -12, LOG_MAX = 3;
export const spectrumPosition = (lambda: number) => (Math.log10(lambda) - LOG_MIN) / (LOG_MAX - LOG_MIN);

export { BANDS };
