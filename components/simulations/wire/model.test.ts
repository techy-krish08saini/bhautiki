import { describe, expect, it } from "vitest";
import { MATERIALS, area, createWire, limits, load, permanentSet, stressAt, strainFor } from "./model";

const p = { material: "steel" as const, F: 0, d: 1, L: 2 };

describe("stretched wire", () => {
  it("obeys Y = FL / AΔL below the elastic limit", () => {
    const s = load(p, createWire(), 100);
    const dL = s.strain * p.L;
    expect((100 * p.L) / (area(1) * dL)).toBeCloseTo(200e9, -6);
  });

  it("the loading curve is continuous and rising up to the ultimate stress", () => {
    const m = MATERIALS.steel;
    const eE = m.elastic / m.Y;
    expect(stressAt("steel", eE - 1e-9)).toBeCloseTo(stressAt("steel", eE + 1e-9), -3);
    expect(stressAt("steel", m.uStrain)).toBeCloseTo(m.ultimate, -3);
    expect(strainFor("steel", 300e6)).toBeGreaterThan(eE);
    expect(stressAt("steel", strainFor("steel", 300e6))).toBeCloseTo(300e6, -3);
  });

  it("returns fully when unloaded within the elastic limit", () => {
    const s = createWire();
    load(p, s, 0.9 * limits(p).elastic);
    load(p, s, 0);
    expect(s.strain).toBeCloseTo(0, 12);
  });

  it("keeps a permanent set after passing the elastic limit", () => {
    const s = createWire();
    load(p, s, 1.2 * limits(p).elastic);
    load(p, s, 0);
    expect(s.strain).toBeGreaterThan(0);
    expect(s.strain).toBeCloseTo(permanentSet(p, s), 12);
  });

  it("breaks above the ultimate stress", () => {
    const s = createWire();
    load(p, s, 1.01 * limits(p).breaking);
    expect(s.broken).toBe(true);
  });
});
