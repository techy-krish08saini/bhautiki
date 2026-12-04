import { describe, expect, it } from "vitest";
import { CV, GAMMA, N, P1, R, T1, V1, along, cycleHeatIn } from "./model";

describe("piston", () => {
  it("isothermal: T constant, ΔU = 0, Q = W = nRT ln 2", () => {
    const e = along({ process: "isothermal", ratio: 2 }, 1);
    expect(e.T).toBeCloseTo(T1, 8);
    expect(e.dU).toBeCloseTo(0, 8);
    expect(e.W).toBeCloseTo(N * R * T1 * Math.log(2), 8);
    expect(e.Q).toBeCloseTo(e.W, 8);
  });

  it("adiabatic: Q = 0 and PV^γ is constant; compression heats the gas", () => {
    const e = along({ process: "adiabatic", ratio: 0.5 }, 1);
    expect(e.Q).toBeCloseTo(0, 6);
    expect(e.P * e.V ** GAMMA).toBeCloseTo(P1 * V1 ** GAMMA, 6);
    expect(e.T).toBeGreaterThan(T1);
  });

  it("isobaric: Q = n Cp ΔT and W = PΔV", () => {
    const e = along({ process: "isobaric", ratio: 1.5 }, 1);
    expect(e.W).toBeCloseTo(P1 * 0.5 * V1, 8);
    expect(e.Q).toBeCloseTo(N * 3.5 * R * (e.T - T1), 6);
  });

  it("isochoric: no work, all heat goes to ΔU", () => {
    const e = along({ process: "isochoric", ratio: 1.5 }, 1);
    expect(e.W).toBe(0);
    expect(e.Q).toBeCloseTo(N * CV * 150, 6);
  });

  it("cycle: back to the start, net work = enclosed area, efficiency below 1", () => {
    const e = along({ process: "cycle", ratio: 2 }, 1);
    expect(e.T).toBeCloseTo(T1, 6);
    expect(e.W).toBeCloseTo((P1 - P1 / 2) * V1, 8);
    expect(e.Q).toBeCloseTo(e.W, 6); // ΔU = 0 over a cycle
    const eff = e.W / cycleHeatIn(2);
    expect(eff).toBeGreaterThan(0);
    expect(eff).toBeLessThan(1);
  });
});
