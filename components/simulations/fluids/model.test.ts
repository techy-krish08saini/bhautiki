import { describe, expect, it } from "vitest";
import { G, PA, RHO, effluxSpeed, fallTime, jetAt, jetRange, pipe, pressureAt } from "./model";

describe("tank", () => {
  it("pressure rises by ρgh: about one atmosphere per 10 m", () => {
    expect(pressureAt(10) - PA).toBeCloseTo(RHO * G * 10, 6);
    expect((pressureAt(10) - PA) / PA).toBeCloseTo(0.97, 2);
  });

  it("Torricelli: v = √(2gh)", () => {
    expect(effluxSpeed(5)).toBeCloseTo(Math.sqrt(98), 10);
  });

  it("the range from the projectile motion matches 2√(h y₀)", () => {
    const p = { H: 3, S: 1, h1: 1, h2: 2 };
    const t = fallTime(p, 1);
    expect(jetAt(1, t).x).toBeCloseTo(jetRange(p, 1), 10);
    expect(jetAt(1, t).y).toBeCloseTo(-(p.S + p.H - 1), 10);
  });

  it("on the ground, the hole at half the depth throws furthest", () => {
    const p = { H: 4, S: 0, h1: 0, h2: 0 };
    expect(jetRange(p, 2)).toBeCloseTo(4, 10);
    expect(jetRange(p, 2)).toBeGreaterThan(jetRange(p, 1.5));
    expect(jetRange(p, 1)).toBeCloseTo(jetRange(p, 3), 10);
  });
});

describe("pipe", () => {
  it("narrow part: faster and lower pressure", () => {
    const r = pipe({ v1: 1, ratio: 2, P1: 20000 });
    expect(r.v2).toBe(2);
    expect(r.P2).toBeCloseTo(20000 - 0.5 * 1000 * 3, 8);
    expect(r.h2).toBeLessThan(r.h1);
  });
});
