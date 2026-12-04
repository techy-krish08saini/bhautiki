import { describe, expect, it } from "vitest";
import { EPS0, capacitance, equipotentialRadius, fieldEnergy, parallel, plateState, pointField, pointPotential, series } from "./model";

const base = { A: 100, d: 2, K: 1, slab: 0, V0: 12 };

describe("capacitor", () => {
  it("empty parallel plates: C = ε₀A/d", () => {
    expect(capacitance(base)).toBeCloseTo((EPS0 * 0.01) / 0.002, 20);
  });

  it("a slab filling the gap multiplies C by K", () => {
    expect(capacitance({ ...base, K: 5, slab: 1 }) / capacitance(base)).toBeCloseTo(5, 10);
  });

  it("E across the gaps adds up to V: E_air(d−t) + E_slab t = V", () => {
    const p = { ...base, K: 4, slab: 0.5 };
    const s = plateState(p, true);
    const d = p.d * 1e-3, t = d * p.slab;
    expect(s.Eair * (d - t) + s.Eslab * t).toBeCloseTo(p.V0, 9);
  });

  it("½CV² equals the energy stored in the field", () => {
    const p = { ...base, K: 3, slab: 0.4 };
    const s = plateState(p, true);
    expect(fieldEnergy(p, s) / s.U).toBeCloseTo(1, 10);
  });

  it("isolated: pulling the plates apart keeps Q, raises V and U", () => {
    const s1 = plateState(base, true);
    const s2 = plateState({ ...base, d: 4 }, false, s1.Q);
    expect(s2.Q).toBe(s1.Q);
    expect(s2.V / s1.V).toBeCloseTo(2, 10);
    expect(s2.U / s1.U).toBeCloseTo(2, 10);
  });

  it("connected: inserting a dielectric raises Q at the same V", () => {
    const s1 = plateState(base, true);
    const s2 = plateState({ ...base, K: 6, slab: 1 }, true);
    expect(s2.V).toBeCloseTo(12, 10);
    expect(s2.Q / s1.Q).toBeCloseTo(6, 10);
  });

  it("E = −dV/dr for a point charge", () => {
    const q = 1e-9, r = 0.05, h = 1e-6;
    const dVdr = (pointPotential(q, r + h) - pointPotential(q, r - h)) / (2 * h);
    expect(-dVdr / pointField(q, r)).toBeCloseTo(1, 6);
    expect(pointPotential(q, equipotentialRadius(q, 90))).toBeCloseTo(90, 9);
  });

  it("series and parallel", () => {
    expect(series([2, 2])).toBeCloseTo(1, 12);
    expect(parallel([2, 3])).toBe(5);
  });
});
