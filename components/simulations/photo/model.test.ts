import { describe, expect, it } from "vitest";
import { EV, H } from "@/lib/physics/light";
import { current, deBroglie, kMax, photonEnergy, saturation, stoppingPotential, threshold } from "./model";

describe("photoelectric effect", () => {
  it("no electrons below the threshold, however bright", () => {
    const f0 = threshold("Na");
    expect(f0).toBeCloseTo(6.65, 2); // ×10¹⁴ Hz
    expect(current({ metal: "Na", f: f0 * 0.98, intensity: 100, V: 5 })).toBe(0);
    expect(current({ metal: "Na", f: f0 * 1.02, intensity: 1, V: 5 })).toBeGreaterThan(0);
  });

  it("K_max = hν − φ, and V₀ against ν has slope h/e for every metal", () => {
    expect(kMax({ metal: "Na", f: 10 })).toBeCloseTo(photonEnergy(10) - 2.75, 12);
    for (const metal of ["Cs", "K", "Ca"] as const) {
      const slope = (stoppingPotential({ metal, f: 14 }) - stoppingPotential({ metal, f: 12 })) / 2e14;
      expect(slope / (H / EV)).toBeCloseTo(1, 10);
    }
  });

  it("brighter light gives more current, not faster electrons", () => {
    const dim = { metal: "K" as const, f: 9, intensity: 20, V: 0 };
    const bright = { ...dim, intensity: 80 };
    expect(saturation(bright) / saturation(dim)).toBeCloseTo(4, 12);
    expect(kMax(bright)).toBe(kMax(dim));
  });

  it("the current falls to zero exactly at the stopping potential", () => {
    const p = { metal: "Cs" as const, f: 8, intensity: 50, V: 0 };
    const V0 = stoppingPotential(p);
    expect(current({ ...p, V: -V0 })).toBeCloseTo(0, 12);
    expect(current({ ...p, V: -V0 / 2 })).toBeCloseTo(saturation(p) / 2, 12);
  });
});

describe("matter waves", () => {
  it("an electron through 100 V has λ ≈ 0.123 nm (1.227/√V)", () => {
    expect(deBroglie(100)).toBeCloseTo(0.1227, 3);
    expect(deBroglie(400) / deBroglie(100)).toBeCloseTo(0.5, 10);
  });
});
