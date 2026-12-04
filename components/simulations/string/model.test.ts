import { describe, expect, it } from "vitest";
import { displacement, harmonic, modeResponse, nearest, peakAmplitude, speed } from "./model";

const p = { f: 0, T: 80, L: 0.6, mu: 5 };

describe("string", () => {
  it("v = √(T/μ) and fₙ = nv/2L", () => {
    expect(speed(p)).toBeCloseTo(Math.sqrt(80 / 0.005), 10);
    expect(harmonic(p, 1)).toBeCloseTo(speed(p) / 1.2, 10);
    expect(harmonic(p, 3)).toBeCloseTo(3 * harmonic(p, 1), 10);
  });

  it("each mode responds fully only at its own frequency", () => {
    const f2 = harmonic(p, 2);
    expect(modeResponse({ ...p, f: f2 }, 2).amp).toBeCloseTo(1, 10);
    expect(modeResponse({ ...p, f: f2 * 1.2 }, 2).amp).toBeLessThan(0.1);
  });

  it("the ends are always nodes", () => {
    const q = { ...p, f: harmonic(p, 3) };
    for (const th of [0, 1, 2.5]) {
      expect(displacement(q, 0, th)).toBeCloseTo(0, 12);
      expect(displacement(q, q.L, th)).toBeCloseTo(0, 12);
    }
  });

  it("at the 3rd harmonic there are nodes at L/3 and 2L/3", () => {
    const q = { ...p, f: harmonic(p, 3) };
    // At resonance the mode lags the drive by 90°, so it peaks at θ = π/2.
    const big = Math.abs(displacement(q, q.L / 6, Math.PI / 2));
    expect(Math.abs(displacement(q, q.L / 3, Math.PI / 2)) / big).toBeLessThan(0.05);
    expect(nearest(q)).toEqual({ n: 3, off: 0 });
  });

  it("resonance curve peaks at the harmonics", () => {
    const f1 = harmonic(p, 1);
    expect(peakAmplitude({ ...p, f: f1 })).toBeGreaterThan(5 * peakAmplitude({ ...p, f: 1.5 * f1 }));
  });
});
