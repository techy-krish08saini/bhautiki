import { describe, expect, it } from "vitest";
import { A, MU0, coilAt, createCoilState, dFluxDz, fluxAt, peakEmf } from "./model";

const base = { N: 200, m: 5, speed: 1, flip: false, motion: "oscillate" as const };

describe("magnet and coil", () => {
  it("flux at the centre is μ₀m/2a and falls as 1/z³ far away", () => {
    expect(fluxAt(5, 0)).toBeCloseTo((MU0 * 5) / (2 * A), 14);
    expect(fluxAt(5, 5) / fluxAt(5, 10)).toBeCloseTo(8, 2); // asymptotic: z ≫ a
  });

  it("dΦ/dz matches a numerical derivative", () => {
    const z = 0.02, h = 1e-7;
    expect(dFluxDz(5, z)).toBeCloseTo((fluxAt(5, z + h) - fluxAt(5, z - h)) / (2 * h), 8);
  });

  it("ε = −N dΦ/dt, checked by differencing the flux in time", () => {
    const s1 = coilAt(base, 0.11, createCoilState());
    const s0 = coilAt(base, 0.11 - 1e-6, createCoilState());
    const s2 = coilAt(base, 0.11 + 1e-6, createCoilState());
    expect(s1.emf).toBeCloseTo((-base.N * (s2.phi - s0.phi)) / 2e-6, 6);
  });

  it("no EMF when the magnet is still, and the EMF reverses with the magnet", () => {
    const still = coilAt({ ...base, motion: "push" }, 0.15 / 1 + 0.5, createCoilState());
    expect(still.emf).toBe(0);
    const a = coilAt(base, 0.11, createCoilState());
    const b = coilAt({ ...base, flip: true }, 0.11, createCoilState());
    expect(b.emf).toBeCloseTo(-a.emf, 12);
  });

  it("a spinning magnet gives ε = NΦ₀ω sin ωt, peak NΦ₀ω", () => {
    const p = { ...base, motion: "spin" as const, speed: 5 };
    const s = coilAt(p, 1 / 20, createCoilState()); // ωt = π/2
    expect(s.emf).toBeCloseTo(peakEmf(p), 10);
  });
});
