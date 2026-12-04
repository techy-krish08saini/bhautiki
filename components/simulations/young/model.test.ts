import { describe, expect, it } from "vitest";
import { firstMinimum, fringeWidth, intensity, malus, refract } from "./model";

const p = { lambda: 600, d: 0.5, D: 1, a: 0.05 };

describe("Young's double slit", () => {
  it("fringe width β = λD/d", () => {
    expect(fringeWidth(p)).toBeCloseTo(1.2, 10); // mm
  });

  it("bright fringes at y = nβ, dark ones halfway between", () => {
    const b = fringeWidth(p);
    expect(intensity(p, 0)).toBeCloseTo(4, 10);
    expect(intensity(p, b) / intensity(p, 0)).toBeGreaterThan(0.95); // the envelope barely falls yet
    expect(intensity(p, b / 2)).toBeCloseTo(0, 10);
    expect(intensity(p, 2.5 * b)).toBeCloseTo(0, 10);
  });

  it("one slit: no fringes, first minimum at λD/a", () => {
    const y1 = firstMinimum(p);
    expect(y1).toBeCloseTo(12, 9);
    expect(intensity(p, y1, "one")).toBeCloseTo(0, 10);
    expect(intensity(p, 0, "one")).toBe(1);
    // falls steadily across the central maximum
    expect(intensity(p, 2, "one")).toBeGreaterThan(intensity(p, 4, "one"));
  });

  it("averaged over the cycle, two slits give 2I₁ on average (energy is redistributed, not lost)", () => {
    const b = fringeWidth(p);
    let two = 0, inc = 0;
    const n = 2000;
    for (let i = 0; i < n; i++) {
      two += intensity(p, (i / n) * b);
      inc += intensity(p, (i / n) * b, "incoherent");
    }
    expect(two / inc).toBeCloseTo(1, 2); // the envelope varies a little across the fringe
  });
});

describe("Huygens and polarisation", () => {
  it("refraction into glass bends towards the normal: sin θ₁ = n sin θ₂", () => {
    const t2 = refract(Math.PI / 6, 1.5);
    expect(Math.sin(Math.PI / 6) / Math.sin(t2)).toBeCloseTo(1.5, 12);
  });
  it("Malus: crossed polaroids pass nothing, at 60° a quarter", () => {
    expect(malus(1, Math.PI / 2)).toBeCloseTo(0, 12);
    expect(malus(1, Math.PI / 3)).toBeCloseTo(0.25, 12);
  });
});
