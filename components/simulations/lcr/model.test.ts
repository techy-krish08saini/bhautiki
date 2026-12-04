import { describe, expect, it } from "vitest";
import { analyse, instant, qFactor, resonance, secondaryVoltage } from "./model";

const base = { V: 10, f: 50, R: 10, L: 100, C: 10, useL: true, useC: true };

describe("series LCR", () => {
  it("at resonance X_L = X_C, Z = R and the current is in step with the voltage", () => {
    const f0 = resonance(base);
    expect(f0).toBeCloseTo(159.15, 2);
    const a = analyse({ ...base, f: f0 });
    expect(a.XL).toBeCloseTo(a.XC, 9);
    expect(a.Z).toBeCloseTo(10, 9);
    expect(a.phi).toBeCloseTo(0, 9);
  });

  it("the current peaks at f₀", () => {
    const f0 = resonance(base);
    const I = (f: number) => analyse({ ...base, f }).Irms;
    expect(I(f0)).toBeGreaterThan(I(f0 * 0.9));
    expect(I(f0)).toBeGreaterThan(I(f0 * 1.1));
    expect(qFactor(base)).toBeCloseTo(10, 9);
  });

  it("v_R + v_L + v_C = v at every instant (Kirchhoff, though the peaks do not add)", () => {
    const a = analyse({ ...base, f: 90 });
    for (let k = 0; k < 20; k++) {
      const x = instant({ ...base, f: 90 }, k * 0.37, a);
      expect(x.vR + x.vL + x.vC).toBeCloseTo(x.v, 9);
    }
  });

  it("an inductor alone: current lags by 90°; a capacitor alone: leads by 90°", () => {
    expect(analyse({ ...base, R: 1e-9, useC: false }).phi).toBeCloseTo(Math.PI / 2, 6);
    expect(analyse({ ...base, R: 1e-9, useL: false }).phi).toBeCloseTo(-Math.PI / 2, 6);
  });

  it("average power over a cycle = V_rms I_rms cos φ = I_rms² R", () => {
    const p = { ...base, f: 120 };
    const a = analyse(p);
    let sum = 0;
    const n = 10000;
    for (let k = 0; k < n; k++) {
      const x = instant(p, (2 * Math.PI * k) / n, a);
      sum += x.v * x.i;
    }
    expect(sum / n).toBeCloseTo(a.power, 6);
    expect(a.power).toBeCloseTo(a.Irms ** 2 * p.R, 9);
  });

  it("rms = peak/√2: the mean of i² over a cycle is I₀²/2", () => {
    const a = analyse(base);
    let s = 0;
    for (let k = 0; k < 1000; k++) s += instant(base, (2 * Math.PI * k) / 1000, a).i ** 2;
    expect(Math.sqrt(s / 1000)).toBeCloseTo(a.Irms, 9);
  });

  it("a transformer steps voltage by the turns ratio", () => {
    expect(secondaryVoltage(230, 1000, 50)).toBeCloseTo(11.5, 9);
  });
});
