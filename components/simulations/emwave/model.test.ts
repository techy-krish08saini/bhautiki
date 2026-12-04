import { describe, expect, it } from "vitest";
import { bFromE, displacementCurrent, fieldsAt, intensity, photonEnergyEv, spectrumPosition, speedFromConstants, wavelength } from "./model";
import { bandOf, wavelengthColor } from "@/lib/physics/light";

describe("electromagnetic waves", () => {
  it("1/√(μ₀ε₀) is the speed of light", () => {
    expect(speedFromConstants() / 2.998e8).toBeCloseTo(1, 3);
  });

  it("λ = c/f, and the bands come out right", () => {
    expect(wavelength(100e6)).toBeCloseTo(2.998, 3); // FM radio
    expect(bandOf(wavelength(100e6))).toBe("radio waves");
    expect(bandOf(wavelength(5.5e14))).toBe("visible light");
    expect(bandOf(wavelength(3e18))).toBe("X-rays");
    expect(bandOf(wavelength(10e9))).toBe("microwaves"); // NCERT: 1 mm to 0.1 m
  });

  it("E and B are in step, with B₀ = E₀/c", () => {
    const a = fieldsAt(100, 1e9, 0.05, 1e-10);
    expect(a.B / a.E).toBeCloseTo(1 / 2.998e8, 15);
    expect(bFromE(299.8)).toBeCloseTo(1e-6, 9);
  });

  it("the wave moves at c: the pattern at (x + cΔt, t + Δt) is the same", () => {
    const f = 1e9, dt = 1e-10;
    expect(fieldsAt(1, f, 0.3 + 2.998e8 * dt, dt).E).toBeCloseTo(fieldsAt(1, f, 0.3, 0).E, 6);
  });

  it("displacement current between the plates equals the current in the wires", () => {
    expect(displacementCurrent(0.5, 0.01)).toBeCloseTo(0.5, 9);
  });

  it("intensity and photon energy", () => {
    expect(intensity(1000)).toBeCloseTo(1327, 0);
    expect(photonEnergyEv(5.45e14)).toBeCloseTo(2.25, 2); // green light
    expect(spectrumPosition(1e-12)).toBe(0);
    expect(wavelengthColor(1000)).toBe("#8a8a90");
  });
});
