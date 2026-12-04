import { describe, expect, it } from "vitest";
import { createSpringState, period, springAt, totalEnergy } from "./model";

const p = { m: 1, k: 20, A: 0.3 };

describe("spring model", () => {
  it("period is 2π√(m/k)", () => {
    expect(period(p)).toBeCloseTo(2 * Math.PI * Math.sqrt(1 / 20), 10);
    expect(period({ m: 4, k: 16, A: 1 })).toBeCloseTo(Math.PI, 10);
  });

  it("returns to x = A after one period", () => {
    const s = springAt(p, period(p), createSpringState());
    expect(s.x).toBeCloseTo(p.A, 10);
    expect(s.v).toBeCloseTo(0, 10);
  });

  it("conserves energy", () => {
    const s = createSpringState();
    for (const t of [0, 0.1, 0.37, 1.2, 5]) {
      springAt(p, t, s);
      expect(s.E).toBeCloseTo(totalEnergy(p), 10);
    }
  });

  it("force is −kx and a = F/m", () => {
    const s = springAt(p, 0.2, createSpringState());
    expect(s.F).toBeCloseTo(-p.k * s.x, 10);
    expect(s.a).toBeCloseTo(s.F / p.m, 10);
  });
});
