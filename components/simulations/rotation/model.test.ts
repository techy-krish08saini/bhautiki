import { describe, expect, it } from "vitest";
import { G, I0, balanced, centreOfMass, createStool, inertia, leverTorque, stepLever, stepStool, stoolEnergy } from "./model";

describe("spinning stool", () => {
  it("I = I₀ + 2mr²", () => {
    expect(inertia(2, 0.5)).toBeCloseTo(I0 + 1, 12);
  });

  it("pulling the masses in keeps L and raises ω and K", () => {
    const p = { m: 2, r: 0.8, torque: 0, pushing: false };
    const s = createStool();
    const before = stoolEnergy(p, s);
    stepStool({ ...p, r: 0.2 }, s, 0.01);
    const after = stoolEnergy({ ...p, r: 0.2 }, s);
    expect(after.L).toBeCloseTo(before.L, 10);
    expect(s.omega).toBeGreaterThan(1.5);
    expect(after.K).toBeGreaterThan(before.K);
    expect(s.omega).toBeCloseTo((inertia(2, 0.8) * 1.5) / inertia(2, 0.2), 10);
  });

  it("a torque gives α = τ/I", () => {
    const p = { m: 1, r: 0.8, torque: 6, pushing: true };
    const s = createStool();
    stepStool(p, s, 0.5);
    expect(s.omega).toBeCloseTo(1.5 + (6 / inertia(1, 0.8)) * 0.5, 10);
  });
});

describe("lever", () => {
  it("balances when m₁d₁ = m₂d₂", () => {
    const p = { m1: 2, d1: 0.6, m2: 3, d2: 0.4 };
    expect(balanced(p)).toBe(true);
    expect(leverTorque(p)).toBeCloseTo(0, 12);
    expect(centreOfMass(p)).toBeCloseTo(0, 12);
    const s = { angle: 0, w: 0 };
    for (let i = 0; i < 100; i++) stepLever(p, s, 0.02);
    expect(Math.abs(s.angle)).toBeLessThan(1e-9);
  });

  it("tips toward the heavier moment", () => {
    const p = { m1: 2, d1: 0.6, m2: 2, d2: 0.4 };
    expect(leverTorque(p)).toBeCloseTo(G * 0.4, 10);
    const s = { angle: 0, w: 0 };
    for (let i = 0; i < 50; i++) stepLever(p, s, 0.02);
    expect(s.angle).toBeGreaterThan(0); // anticlockwise: the left side goes down
  });
});
