import { describe, expect, it } from "vitest";
import { MU0, force, launch, loopTorque, parallelForce, period, pitch, radius, selectorSpeed, stepLoop, stepParticle, wireField } from "./model";

const base = { v: 1, theta: 90, B: 0.05, E: 0, sign: 1 };

describe("charged particle in fields", () => {
  it("in B alone the speed never changes and the path is a circle of r = mv/qB", () => {
    const s = launch(base);
    const T = period(base), dt = T / 2000;
    let maxX = 0;
    for (let i = 0; i < 2000; i++) {
      stepParticle(s, base, dt);
      maxX = Math.max(maxX, Math.abs(s.pos[2]));
    }
    expect(Math.hypot(...s.vel) / 1e5).toBeCloseTo(1, 10);
    expect(maxX / (2 * radius(base))).toBeCloseTo(1, 3); // the circle's diameter
    expect(Math.hypot(...s.pos)).toBeLessThan(radius(base) * 0.01); // back where it started after one period
  });

  it("the period does not depend on speed", () => {
    expect(period({ ...base, v: 3 })).toBe(period(base));
    expect(radius({ ...base, v: 3 }) / radius(base)).toBeCloseTo(3, 10);
  });

  it("at an angle to B it spirals: one turn moves it one pitch along B", () => {
    const p = { ...base, theta: 60 };
    const s = launch(p);
    const T = period(p);
    for (let i = 0; i < 4000; i++) stepParticle(s, p, T / 4000);
    expect(s.pos[1] / pitch(p)).toBeCloseTo(1, 6);
  });

  it("crossed fields pass the selector speed v = E/B straight through", () => {
    const p = { ...base, E: 5 }; // 5 kV/m ÷ 0.05 T = 10⁵ m/s
    expect(selectorSpeed(p)).toBeCloseTo(1e5, 6);
    const s = launch(p);
    for (let i = 0; i < 1000; i++) stepParticle(s, p, 1e-9);
    expect(Math.abs(s.pos[2])).toBeLessThan(1e-9);
    expect(Math.hypot(...force(launch(p), p))).toBeLessThan(1e-25);
  });

  it("the magnetic force is ⟂ to v and flips with the charge", () => {
    const s = launch(base);
    const F = force(s, base);
    expect(F[0] * s.vel[0] + F[1] * s.vel[1] + F[2] * s.vel[2]).toBeCloseTo(0, 30);
    expect(force(s, { ...base, sign: -1 })[2]).toBeCloseTo(-F[2], 30);
  });
});

describe("currents and fields", () => {
  it("long wire: B = μ₀I/2πr, and ∮B·dl = μ₀I", () => {
    const B = wireField(10, 0.05);
    expect(B).toBeCloseTo(4e-5, 12);
    expect(B * 2 * Math.PI * 0.05).toBeCloseTo(MU0 * 10, 15);
  });

  it("parallel wires 1 m apart, 1 A each: 2 × 10⁻⁷ N/m (the old ampere)", () => {
    expect(parallelForce(1, 1, 1)).toBeCloseTo(2e-7, 15);
  });

  it("a loop in a field turns to line up and settles there", () => {
    const s = { th: 1.4, w: 0 };
    for (let i = 0; i < 20000; i++) stepLoop(s, loopTorque(50, 1, 0.01, 0.2, 1), 1e-3, 2e-3, 1e-3);
    expect(Math.abs(s.th)).toBeLessThan(0.01);
  });
});
