import { describe, expect, it } from "vitest";
import { createGas, idealPressure, kineticTemperature, maxwell, rmsSpeed, setSide, setTemperature, stepGas } from "./model";

describe("gas in a box", () => {
  it("measured pressure agrees with P = NkT/V (T from the molecules themselves)", () => {
    const p = { N: 600, T: 2, side: 4 };
    const g = createGas(p, 7);
    const T = kineticTemperature(g); // a finite sample is never exactly at the requested T
    for (let i = 0; i < 4000; i++) stepGas(g, 0.005, 20);
    expect(g.pressure / idealPressure({ ...p, T })).toBeCloseTo(1, 1);
  });

  it("⟨½mv²⟩ ≈ 3/2 kT, so v_rms ≈ √(3kT/m)", () => {
    const g = createGas({ N: 4000, T: 1.5, side: 4 }, 3);
    expect(rmsSpeed(g) / Math.sqrt(3 * 1.5)).toBeCloseTo(1, 1);
  });

  it("doubling T multiplies v_rms by √2", () => {
    const g = createGas({ N: 500, T: 1, side: 4 }, 5);
    const a = rmsSpeed(g);
    setTemperature(g, 2);
    expect(rmsSpeed(g) / a).toBeCloseTo(Math.SQRT2, 10);
  });

  it("halving the volume (same N, T) doubles the measured pressure", () => {
    const p = { N: 600, T: 2, side: 4 };
    const g = createGas(p, 11);
    const T = kineticTemperature(g);
    setSide(g, 4 / Math.cbrt(2));
    for (let i = 0; i < 4000; i++) stepGas(g, 0.005, 20);
    expect(g.pressure / (2 * idealPressure({ ...p, T }))).toBeCloseTo(1, 1);
  });

  it("the Maxwell distribution integrates to 1", () => {
    let s = 0;
    for (let v = 0; v < 20; v += 0.001) s += maxwell(v, 2) * 0.001;
    expect(s).toBeCloseTo(1, 3);
  });
});
