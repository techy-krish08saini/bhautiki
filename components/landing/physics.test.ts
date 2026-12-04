import { describe, expect, it } from "vitest";
import {
  createPendulum,
  fanArea,
  fieldAt,
  keplerPeriod,
  largeAnglePeriod,
  orbitAtAphelion,
  radiatedE,
  smallAnglePeriod,
  stepOrbit,
  stepPendulum,
  traceFieldLine,
} from "./physics";

const deg = Math.PI / 180;

describe("pendulum", () => {
  it("small swings match 2π√(L/g)", () => {
    const s = createPendulum(5 * deg);
    for (let i = 0; i < 4000; i++) stepPendulum(s, 2.5, 1 / 240);
    expect(s.period).toBeCloseTo(largeAnglePeriod(2.5, 5 * deg), 3);
    expect(Math.abs(s.period / smallAnglePeriod(2.5) - 1)).toBeLessThan(0.001);
  });

  it("large swings take slightly longer", () => {
    const s = createPendulum(35 * deg);
    for (let i = 0; i < 4000; i++) stepPendulum(s, 2.5, 1 / 240);
    expect(s.period).toBeCloseTo(largeAnglePeriod(2.5, 35 * deg), 2);
    expect(s.period).toBeGreaterThan(smallAnglePeriod(2.5) * 1.02);
  });
});

describe("orbit", () => {
  const a = 5 / 3, e = 0.5, GM = 7.3;
  it("returns to aphelion after one Kepler period", () => {
    const b = orbitAtAphelion(a, e, GM);
    const T = keplerPeriod(a, GM);
    const n = 3000;
    for (let i = 0; i < n; i++) stepOrbit(b, GM, T / n);
    expect(b.x).toBeCloseTo(0, 2);
    expect(b.y).toBeCloseTo(-a * (1 + e), 2);
  });

  it("sweeps equal areas in equal times (Kepler II)", () => {
    const b = orbitAtAphelion(a, e, GM);
    const T = keplerPeriod(a, GM);
    const areas: number[] = [];
    for (let k = 0; k < 4; k++) {
      const pts = [b.x, b.y];
      for (let i = 0; i < 200; i++) {
        stepOrbit(b, GM, T / 4 / 200);
        pts.push(b.x, b.y);
      }
      areas.push(fanArea(pts));
    }
    for (const A of areas) expect(A).toBeCloseTo(areas[0], 2);
    // Four equal sectors make the whole ellipse: πab
    expect(areas.reduce((s, A) => s + A, 0)).toBeCloseTo(Math.PI * a * a * Math.sqrt(1 - e * e), 2);
  });
});

describe("field", () => {
  it("falls as 1/r²", () => {
    const out: [number, number, number] = [0, 0, 0];
    fieldAt([{ x: 0, y: 0, z: 0, q: 1 }], 2, 0, 0, out);
    expect(out[0]).toBeCloseTo(0.25, 6);
  });

  it("dipole lines leave + and end on −", () => {
    const cs = [
      { x: 0, y: 0, z: 0, q: 1 },
      { x: 2, y: 0, z: 0, q: -1 },
    ];
    const buf = new Float32Array(400 * 3);
    const n = traceFieldLine(cs, [0.15 * Math.cos(0.5), 0.15 * Math.sin(0.5), 0], buf, 0, { maxSteps: 400 });
    const [x, y] = [buf[(n - 1) * 3], buf[(n - 1) * 3 + 1]];
    expect(Math.hypot(x - 2, y)).toBeLessThan(0.2);
  });
});

describe("radiation", () => {
  it("is zero ahead of the wavefront and delayed by x/c", () => {
    expect(radiatedE(5, 1, 2, 3)).toBe(0);
    expect(radiatedE(3, 1.5, Math.PI, 3)).toBeCloseTo(Math.sin(Math.PI * 0.5), 10);
  });
});
