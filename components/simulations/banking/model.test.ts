import { describe, expect, it } from "vitest";
import { G, analyse, startState, step } from "./model";

describe("banked curve", () => {
  it("needs no friction at v₀ = √(rg tanθ)", () => {
    const v0 = Math.sqrt(100 * G * Math.tan((10 * Math.PI) / 180));
    const a = analyse({ v: v0, r: 100, theta: 10, mu: 0 });
    expect(a.f).toBeCloseTo(0, 10);
    expect(a.verdict).toBe("holds");
    expect(a.v0).toBeCloseTo(v0, 10);
  });

  it("friction reaches μN exactly at v_max", () => {
    const p = { v: 0, r: 50, theta: 15, mu: 0.4 };
    const { vmax } = analyse(p);
    const a = analyse({ ...p, v: vmax });
    expect(a.f / a.n).toBeCloseTo(0.4, 8);
    expect(analyse({ ...p, v: vmax * 1.01 }).verdict).toBe("slides-out");
    expect(analyse({ ...p, v: vmax * 0.99 }).verdict).toBe("holds");
  });

  it("flat road: friction provides all of mv²/r", () => {
    const a = analyse({ v: 10, r: 50, theta: 0, mu: 0.8 });
    expect(a.f).toBeCloseTo(2, 10);
    expect(a.n).toBeCloseTo(G, 10);
  });

  it("too slow on a steep frictionless bank: slides in", () => {
    expect(analyse({ v: 2, r: 50, theta: 30, mu: 0 }).verdict).toBe("slides-in");
  });

  it("with no inward force at all, the car goes straight and leaves the road", () => {
    const p = { v: 15, r: 50, theta: 0, mu: 0 };
    const s = startState(p);
    for (let i = 0; i < 400 && !s.off; i++) step(p, s, 0.02);
    expect(s.off).toBe(true);
    expect(s.x).toBeCloseTo(50, 6); // moved only along the original tangent
  });

  it("holding: stays on the circle of radius r", () => {
    const p = { v: 12, r: 40, theta: 20, mu: 0.3 };
    const s = startState(p);
    for (let i = 0; i < 200; i++) step(p, s, 0.03);
    expect(Math.hypot(s.x, s.z)).toBeCloseTo(40, 8);
  });
});

describe("velocity while holding", () => {
  it("is tangent to the circle and of size v", () => {
    const p = { v: 12, r: 40, theta: 20, mu: 0.3 };
    const s = startState(p);
    for (let i = 0; i < 37; i++) step(p, s, 0.03);
    expect(Math.hypot(s.vx, s.vz)).toBeCloseTo(12, 8);
    expect(s.x * s.vx + s.z * s.vz).toBeCloseTo(0, 6);
    // matches the numerical derivative of position
    const x0 = s.x, z0 = s.z;
    step(p, s, 1e-4);
    expect((s.x - x0) / 1e-4).toBeCloseTo(s.vx, 2);
    expect((s.z - z0) / 1e-4).toBeCloseTo(s.vz, 2);
  });
});
