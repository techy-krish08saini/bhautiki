import { describe, expect, it } from "vitest";
import { EPS0, K, enclosedCharge, fieldAt, fluxThroughSphere, gaussPrediction, magnitude, preset, type PointCharge } from "./model";

describe("electric field", () => {
  it("Coulomb field of 1 nC at 3 cm is about 10⁴ N/C", () => {
    const E = fieldAt([{ id: "a", x: 0, y: 0, z: 0, q: 1 }], [3, 0, 0]);
    expect(E[0]).toBeCloseTo((K * 1e-9) / 0.03 ** 2, 6);
    expect(E[1]).toBe(0);
  });

  it("superposition: the field halfway between a dipole points from + to −", () => {
    const E = fieldAt(preset("dipole"), [0, 0, 0]);
    expect(E[0]).toBeGreaterThan(0);
    expect(magnitude(E)).toBeCloseTo((2 * K * 2e-9) / 0.03 ** 2, 3);
  });

  it("field is zero midway between equal like charges", () => {
    expect(magnitude(fieldAt(preset("like"), [0, 0, 0]))).toBeLessThan(1e-6);
  });
});

describe("Gauss's law, checked numerically", () => {
  const charges: PointCharge[] = [
    { id: "a", x: 1, y: 0.5, z: -1, q: 2 },
    { id: "b", x: 9, y: 0, z: 0, q: -3 },
  ];

  it("flux equals q_enc / ε₀ for an enclosed charge, off centre", () => {
    const s = { x: 0, y: 0, z: 0, r: 4 };
    expect(enclosedCharge(charges, s)).toBe(2);
    const phi = fluxThroughSphere(charges, s, 4000);
    expect(phi / gaussPrediction(charges, s)).toBeCloseTo(1, 2);
    expect(gaussPrediction(charges, s)).toBeCloseTo((2e-9) / EPS0, 6);
  });

  it("flux does not depend on the size of the surface", () => {
    const a = fluxThroughSphere(charges, { x: 0, y: 0, z: 0, r: 3 }, 4000);
    const b = fluxThroughSphere(charges, { x: 0, y: 0, z: 0, r: 7 }, 4000);
    expect(a / b).toBeCloseTo(1, 2);
  });

  it("flux is zero when no charge is inside", () => {
    const s = { x: -6, y: 0, z: 0, r: 3 };
    expect(enclosedCharge(charges, s)).toBe(0);
    const scale = (2e-9) / EPS0;
    expect(Math.abs(fluxThroughSphere(charges, s, 4000)) / scale).toBeLessThan(0.01);
  });
});
