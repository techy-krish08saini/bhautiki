import { describe, expect, it } from "vitest";
import { closestApproach, collapseTime, deflection, energy, radius, trajectory, transition } from "./model";

describe("Rutherford scattering", () => {
  it("the integrated path bends by 2·arctan(d₀/2b)", () => {
    for (const b of [0.2, 0.5, 1, 3]) {
      const { angle } = trajectory(b);
      expect(Math.abs(angle)).toBeCloseTo(deflection(b), 1);
    }
  });
  it("small impact parameters bounce back; large ones barely turn", () => {
    expect(deflection(0.02)).toBeGreaterThan((170 * Math.PI) / 180);
    expect(deflection(20)).toBeLessThan((3 * Math.PI) / 180);
  });
  it("5.5 MeV alphas get no closer than about 41 fm to gold", () => {
    expect(closestApproach(5.5, 79)).toBeCloseTo(41.4, 1);
  });
});

describe("Bohr hydrogen", () => {
  it("levels and radii", () => {
    expect(energy(1)).toBe(-13.6);
    expect(energy(2)).toBeCloseTo(-3.4, 10);
    expect(radius(2) / radius(1)).toBe(4);
  });
  it("Balmer Hα (3 → 2) is red, 656 nm; Lyman α is 122 nm ultraviolet", () => {
    const ha = transition(3, 2);
    expect(ha.lambda).toBeCloseTo(656.3, 0);
    expect(ha.series).toBe("Balmer");
    expect(ha.band).toBe("visible");
    const la = transition(2, 1);
    expect(la.lambda).toBeCloseTo(121.5, 0);
    expect(la.band).toBe("ultraviolet");
    expect(transition(4, 3).band).toBe("infrared");
  });
  it("Balmer limit (∞ → 2) is near 365 nm", () => {
    expect(transition(1e6, 2).lambda).toBeCloseTo(364.7, 0);
  });
  it("a classical atom would collapse in about 10⁻¹¹ s", () => {
    expect(collapseTime()).toBeGreaterThan(1e-11);
    expect(collapseTime()).toBeLessThan(2e-11);
  });
});
