/**
 * Dual nature of radiation and matter.
 *
 * Photoelectric effect (Einstein):  K_max = hν − φ₀ = e V₀
 *   no emission below the threshold ν₀ = φ₀/h, however bright the light
 *   V₀ against ν is a straight line of slope h/e, whatever the metal
 *   the photocurrent is proportional to the intensity (photons per second)
 * Model of the current here: electrons leave with kinetic energies spread
 * evenly from 0 to K_max; a retarding voltage V stops those with K < eV.
 * De Broglie:  λ = h/p;  an electron accelerated through V volts has
 *   λ = h/√(2meV) ≈ 1.227/√V nm.
 */

import { EV, H } from "@/lib/physics/light";

export const ME = 9.109e-31;

/** Work functions, eV (NCERT table). */
export const METALS = { Cs: 2.14, K: 2.3, Na: 2.75, Ca: 3.2, Cu: 4.65 } as const;
export type Metal = keyof typeof METALS;

export type PhotoParams = {
  metal: Metal;
  /** Frequency, 10¹⁴ Hz */
  f: number;
  /** Intensity, % */
  intensity: number;
  /** Anode voltage, V (negative: retarding) */
  V: number;
};

/** Photon energy in eV for f in 10¹⁴ Hz. */
export const photonEnergy = (f: number) => (H * f * 1e14) / EV;
export const kMax = (p: Pick<PhotoParams, "metal" | "f">) => Math.max(0, photonEnergy(p.f) - METALS[p.metal]);
/** Stopping potential, V. */
export const stoppingPotential = kMax;
/** Threshold frequency, 10¹⁴ Hz. */
export const threshold = (metal: Metal) => (METALS[metal] * EV) / H / 1e14;
/** Saturation current, µA, for intensity in %. */
export const saturation = (p: Pick<PhotoParams, "metal" | "f" | "intensity">) => (photonEnergy(p.f) > METALS[p.metal] ? 0.4 * p.intensity : 0);

/** Photocurrent, µA. */
export function current(p: PhotoParams) {
  const Is = saturation(p);
  if (Is === 0) return 0;
  if (p.V >= 0) return Is;
  const K = kMax(p);
  return Is * Math.max(0, 1 - -p.V / K);
}

/** De Broglie wavelength of an electron accelerated through V volts, nm. */
export const deBroglie = (V: number) => (H / Math.sqrt(2 * ME * EV * V)) * 1e9;
