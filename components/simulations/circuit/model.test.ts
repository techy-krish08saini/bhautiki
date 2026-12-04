import { describe, expect, it } from "vitest";
import { balancedS, createElectrons, meanVx, network, solve, solveCircuit, stepElectrons } from "./model";

const base = { eps: 6, r: 1, R1: 5, R2: 10, R3: 15, R4: 20 };

describe("circuits", () => {
  it("a cell and one resistor: I = ε/(R + r), terminal V = ε − Ir", () => {
    const s = solveCircuit("single", base);
    expect(s.Icell).toBeCloseTo(1, 10);
    expect(s.I.R1).toBeCloseTo(1, 10);
    expect(s.terminal).toBeCloseTo(5, 10);
  });

  it("parallel: I1 = I2 + I3, and the currents split inversely to resistance", () => {
    const s = solveCircuit("parallel", base);
    expect(s.I.R1).toBeCloseTo(s.I.R2 + s.I.R3, 10);
    expect(s.I.R2 / s.I.R3).toBeCloseTo(15 / 10, 10);
    const Rtot = base.r + base.R1 + (10 * 15) / 25;
    expect(s.Icell).toBeCloseTo(base.eps / Rtot, 10);
  });

  it("Kirchhoff's loop rule holds round every loop of the bridge", () => {
    const p = { ...base, R4: 33 };
    const { V, I } = solveCircuit("bridge", p);
    // Loop A → B → D → A through P, G and R:  I_P·P + I_G·G − I_R·R = 0
    expect(I.R1 * p.R1 + I.G * 50 - I.R3 * p.R3).toBeCloseTo(0, 9);
    // and every junction balances
    expect(I.cell - I.R1 - I.R3).toBeCloseTo(0, 10);
    expect(I.R1 - I.R2 - I.G).toBeCloseTo(0, 10);
    expect(V[0]).toBe(0);
  });

  it("a balanced bridge has no galvanometer current", () => {
    const p = { ...base, R4: balancedS(base) };
    expect(Math.abs(solveCircuit("bridge", p).I.G)).toBeLessThan(1e-12);
    expect(Math.abs(solveCircuit("bridge", { ...p, R4: p.R4 * 1.2 }).I.G)).toBeGreaterThan(1e-4);
  });

  it("the solver handles any network (two cells in series aiding)", () => {
    const { I } = solve(3, [
      { id: "c1", a: 0, b: 1, R: 1, emf: 2 },
      { id: "c2", a: 1, b: 2, R: 1, emf: 2 },
      { id: "R", a: 2, b: 0, R: 2 },
    ]);
    expect(I.R).toBeCloseTo(1, 10);
    expect(network("single", base).branches).toHaveLength(2);
  });
});

describe("drift", () => {
  it("the mean velocity settles at v_d = aτ, far below the random speed", () => {
    const p = { a: 0.8, tau: 0.2, vth: 2, half: 1.5, radius: 0.3 };
    const e = createElectrons(3000, p, 9);
    let sum = 0, count = 0;
    for (let i = 0; i < 3000; i++) {
      stepElectrons(e, p, 0.002);
      if (i > 1000) {
        sum += meanVx(e);
        count++;
      }
    }
    // a finite sample of random speeds 12× larger than the drift: allow 10 %
    expect(Math.abs(sum / count / (p.a * p.tau) - 1)).toBeLessThan(0.1);
    expect(p.a * p.tau).toBeLessThan(p.vth / 10);
  });

  it("no field, no drift", () => {
    const p = { a: 0, tau: 0.2, vth: 2, half: 1.5, radius: 0.3 };
    const e = createElectrons(4000, p, 3);
    for (let i = 0; i < 500; i++) stepElectrons(e, p, 0.002);
    expect(Math.abs(meanVx(e))).toBeLessThan(0.08);
  });
});
