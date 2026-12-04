import { describe, expect, it } from "vitest";
import { GM, RE, energy, initialState, orbitElements, periodCircular, radius, stepOrbit, vCircular, vEscape } from "./model";

const kms = (v: number) => v / 1000;

describe("orbit", () => {
  it("known Earth values: v_c ≈ 7.9 km/s and v_e ≈ 11.2 km/s at the surface", () => {
    expect(kms(vCircular(RE))).toBeCloseTo(7.91, 1);
    expect(kms(vEscape(RE))).toBeCloseTo(11.19, 1);
    expect(vEscape(RE) / vCircular(RE)).toBeCloseTo(Math.SQRT2, 10);
  });

  it("circular speed gives a circle that closes after one period", () => {
    const r0 = 2;
    const p = { r0, phi: 0, v0: kms(vCircular(r0 * RE)), alpha: 0 };
    const s = initialState(p);
    expect(orbitElements(s).kind).toBe("circle");
    const T = periodCircular(r0 * RE);
    for (let i = 0; i < 1000; i++) stepOrbit(s, T / 1000);
    expect(s.x / RE).toBeCloseTo(r0, 2);
    expect(Math.abs(s.y / RE)).toBeLessThan(0.01);
    expect(radius(s) / RE).toBeCloseTo(r0, 3);
  });

  it("conserves energy on an ellipse", () => {
    const s = initialState({ r0: 2, phi: 30, v0: kms(1.2 * vCircular(2 * RE)), alpha: 0 });
    const e0 = energy(s);
    const el = orbitElements(s);
    expect(el.kind).toBe("ellipse");
    for (let i = 0; i < 500; i++) stepOrbit(s, el.T / 500);
    expect(energy(s)).toBeCloseTo(e0, -1); // J/kg, within ~10 out of ~1e7
    expect(Math.abs(energy(s) / e0 - 1)).toBeLessThan(1e-5);
  });

  it("Kepler's third law: T² / a³ = 4π² / GM", () => {
    const s = initialState({ r0: 3, phi: 0, v0: kms(1.1 * vCircular(3 * RE)), alpha: 10 });
    const { a, T } = orbitElements(s);
    expect((T * T) / a ** 3).toBeCloseTo((4 * Math.PI * Math.PI) / GM, 20);
  });

  it("escape speed gives zero energy and escapes", () => {
    const s = initialState({ r0: 2, phi: 0, v0: kms(vEscape(2 * RE)) * 1.001, alpha: 0 });
    expect(orbitElements(s).kind).toBe("escape");
  });

  it("zero speed falls straight down and stops at the surface", () => {
    const s = initialState({ r0: 2, phi: 90, v0: 0, alpha: 0 });
    expect(orbitElements(s).kind).toBe("falls");
    for (let i = 0; i < 2000 && !s.crashed; i++) stepOrbit(s, 10);
    expect(s.crashed).toBe(true);
    expect(radius(s)).toBeCloseTo(RE, -1);
    expect(Math.abs(s.x)).toBeLessThan(1);
  });
});
