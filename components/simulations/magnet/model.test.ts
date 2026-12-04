import { describe, expect, it } from "vitest";
import { appliedField, dipAngle, fieldAt, needlePeriod, poles, stepNeedle, traceLine, type Env } from "./model";

const magnet = { x: 0, z: 0, angle: 0, L: 0.1, qm: 1 };
const env = (over: Partial<Env> = {}): Env => ({ magnet, earth: 0, sample: { kind: "none", x: 1, z: 0, a: 0.15 }, ...over });

describe("bar magnet", () => {
  it("far away it is a dipole: B = 2m/r³ on the axis, m/r³ on the equator", () => {
    const m = magnet.qm * magnet.L, r = 3;
    const ax = appliedField(env(), r, 0, [0, 0]);
    const eq = appliedField(env(), 0, r, [0, 0]);
    expect(ax[0] / ((2 * m) / r ** 3)).toBeCloseTo(1, 2); // corrections are of order (L/r)²
    expect(-eq[0] / (m / r ** 3)).toBeCloseTo(1, 2); // on the equator it points back, N → S direction reversed
  });

  it("a line leaving the north pole ends at the south pole", () => {
    const e = env({ magnet: { ...magnet, L: 0.8 } });
    const { N, S } = poles(e.magnet);
    const out = new Float32Array(2000);
    const n = traceLine(e, N.x + 0.05 * Math.cos(1), N.z + 0.05 * Math.sin(1), out, { max: 1000 });
    const ex = out[(n - 1) * 2], ez = out[(n - 1) * 2 + 1];
    expect(Math.hypot(ex - S.x, ez - S.z)).toBeLessThan(0.1);
  });
});

describe("matter in a field", () => {
  const B0 = env({ earth: 1, magnet: { ...magnet, qm: 0 } }); // a uniform field of 1 along x
  it("inside a ferromagnetic sphere the field is about 3 B₀", () => {
    const b = fieldAt({ ...B0, sample: { kind: "ferro", x: 0, z: 0, a: 0.3 } }, 0, 0, [0, 0]);
    expect(b[0]).toBeCloseTo(2.994, 2);
  });
  it("a diamagnet weakens the field inside, a paramagnet strengthens it", () => {
    const dia = fieldAt({ ...B0, sample: { kind: "dia", x: 0, z: 0, a: 0.3 } }, 0, 0, [0, 0]);
    const para = fieldAt({ ...B0, sample: { kind: "para", x: 0, z: 0, a: 0.3 } }, 0, 0, [0, 0]);
    expect(dia[0]).toBeLessThan(1);
    expect(para[0]).toBeGreaterThan(1);
  });
  it("B is continuous (normal part) across the sphere's surface on the axis", () => {
    const e = { ...B0, sample: { kind: "para" as const, x: 0, z: 0, a: 0.3 } };
    const inside = fieldAt(e, 0.2999, 0, [0, 0])[0], outside = fieldAt(e, 0.3001, 0, [0, 0])[0];
    expect(inside).toBeCloseTo(outside, 2);
  });
});

describe("needles and the Earth", () => {
  it("dip: tan δ = 2 tan λ; 0 at the equator, 90° at the pole", () => {
    expect(dipAngle(0)).toBe(0);
    expect((dipAngle(Math.PI / 4) * 180) / Math.PI).toBeCloseTo(63.43, 2);
    expect(dipAngle(Math.PI / 2 - 1e-9)).toBeCloseTo(Math.PI / 2, 6);
  });
  it("a needle swings with period 2π√(I/mB)", () => {
    const s = { th: 0.05, w: 0 }, mB = 2, I = 0.5, dt = 1e-4;
    const crossings: number[] = [];
    let t = 0, last = s.th;
    while (crossings.length < 3) {
      stepNeedle(s, mB, I, 0, dt);
      t += dt;
      if (last > 0 && s.th <= 0) crossings.push(t);
      last = s.th;
    }
    expect((crossings[2] - crossings[1]) / needlePeriod(mB, I)).toBeCloseTo(1, 3);
  });
});
