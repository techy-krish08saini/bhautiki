import { describe, expect, it } from "vitest";
import { C_ICE, C_WATER, L_FUSION, L_VAPOUR, cooling, expansion, stages, stateAfter } from "./model";

const p = { m: 0.5, P: 1000, T0: -20 };

describe("heating curve", () => {
  it("the stages need m c ΔT and m L", () => {
    const s = stages(p);
    expect(s.q1).toBeCloseTo(0.5 * C_ICE * 20, 8);
    expect(s.q2).toBeCloseTo(0.5 * L_FUSION, 8);
    expect(s.q3).toBeCloseTo(0.5 * C_WATER * 100, 8);
    expect(s.q4).toBeCloseTo(0.5 * L_VAPOUR, 8);
  });

  it("temperature stays at 0 °C while melting and 100 °C while boiling", () => {
    const s = stages(p);
    expect(stateAfter(p, s.toMelt + s.q2 / 2)).toMatchObject({ T: 0, phase: "melting" });
    expect(stateAfter(p, s.toMelt + s.q2 / 2).ice).toBeCloseTo(0.25, 10);
    expect(stateAfter(p, s.toBoil + s.q4 / 4)).toMatchObject({ T: 100, phase: "boiling" });
  });

  it("is continuous at every stage boundary", () => {
    const s = stages(p);
    for (const q of [s.toMelt, s.melted, s.toBoil, s.boiled]) {
      expect(stateAfter(p, q - 1e-6).T).toBeCloseTo(stateAfter(p, q + 1e-6).T, 4);
    }
  });

  it("boiling takes far longer than warming the water from 0 to 100 °C", () => {
    const s = stages(p);
    expect(s.q4 / s.q3).toBeGreaterThan(5);
  });
});

describe("expansion and cooling", () => {
  it("a 12 m steel rail grows about 5.8 mm for 40 °C", () => {
    expect(expansion(12, 40) * 1000).toBeCloseTo(5.76, 6);
  });
  it("cooling approaches the surroundings", () => {
    expect(cooling(25, 85, 0.1, 0)).toBe(85);
    expect(cooling(25, 85, 0.1, 1000)).toBeCloseTo(25, 6);
  });
});
