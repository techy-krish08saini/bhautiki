import { describe, expect, it } from "vitest";
import { bindingEnergy, curve, density, massDefect, nuclide, perNucleon, qValue, semf } from "./model";

describe("binding energy", () => {
  it("⁴He: Δm ≈ 0.0304 u, B ≈ 28.3 MeV, 7.07 MeV per nucleon", () => {
    const he = nuclide("He4");
    expect(massDefect(he)).toBeCloseTo(0.0304, 4);
    expect(bindingEnergy(he)).toBeCloseTo(28.3, 1);
    expect(perNucleon(he)).toBeCloseTo(7.07, 2);
  });

  it("⁵⁶Fe sits near the top of the curve (8.79 MeV); ²³⁵U lower (7.59)", () => {
    expect(perNucleon(nuclide("Fe56"))).toBeCloseTo(8.79, 2);
    expect(perNucleon(nuclide("U235"))).toBeCloseTo(7.59, 2);
    expect(perNucleon(nuclide("H2"))).toBeCloseTo(1.11, 2);
  });

  it("the liquid-drop formula peaks near A ≈ 60 at about 8.7–8.8 MeV", () => {
    let best = 0, bestA = 0;
    for (let A = 10; A <= 240; A++) if (curve(A) > best) [best, bestA] = [curve(A), A];
    expect(bestA).toBeGreaterThan(50);
    expect(bestA).toBeLessThan(75);
    expect(best).toBeGreaterThan(8.6);
    expect(best).toBeLessThan(8.9);
    expect(semf(56, 26) / 56).toBeCloseTo(8.79, 1);
  });

  it("nuclear density is the same for every A, about 2.3 × 10¹⁷ kg/m³", () => {
    expect(density(4) / density(238)).toBeCloseTo(1, 10);
    expect(density(56) / 2.3e17).toBeCloseTo(1, 1);
  });
});

describe("reactions", () => {
  it("fission of ²³⁵U releases about 170–200 MeV", () => {
    expect(qValue("fission")).toBeGreaterThan(170);
    expect(qValue("fission")).toBeLessThan(200);
  });
  it("D–T fusion releases 17.6 MeV", () => {
    expect(qValue("fusion")).toBeCloseTo(17.6, 1);
  });
});
