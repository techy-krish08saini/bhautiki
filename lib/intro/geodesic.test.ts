import { describe, expect, it } from "vitest";
import { CRITICAL_B, deflection, trace } from "./geodesic";

describe("light around the black hole (the shader's integrator)", () => {
  it("rays aimed inside b = 3√3/2 are captured; outside, they escape", () => {
    const shoot = (b: number) => trace([-60, b, 0], [1, 0, 0], { stepScale: 0.004, steps: 400000 }).captured;
    // Rays very near b_crit circle the photon sphere many times, so step errors decide them; test a clear margin.
    expect(shoot(CRITICAL_B - 0.15)).toBe(true);
    expect(shoot(CRITICAL_B + 0.15)).toBe(false);
    expect(shoot(0.5)).toBe(true);
  });

  it("far away, light bends by 2R_s/b (Einstein's 4GM/c²b)", () => {
    const b = 200;
    expect(deflection(b) / (2 / b)).toBeCloseTo(1, 1);
  });

  it("closer passes bend more", () => {
    expect(deflection(6)).toBeGreaterThan(deflection(12));
    expect(deflection(12)).toBeGreaterThan(deflection(24));
  });

  it("with no mass, light goes straight", () => {
    const { dir } = trace([-50, 3, 0], [1, 0, 0], { mass: 0 });
    expect(dir[1]).toBeCloseTo(0, 12);
  });
});
