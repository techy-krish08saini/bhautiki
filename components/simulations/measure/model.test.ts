import { describe, expect, it } from "vitest";
import { C, DIM, dimEq, dimMul, dimPow, echoTime, measure, sigFigs, toSig } from "./model";

describe("echo ranging", () => {
  it("the Moon's echo takes about 2.56 s", () => {
    expect(echoTime(3.844e8)).toBeCloseTo(2.564, 3);
  });

  it("a coarser clock gives fewer significant figures", () => {
    const fine = measure("moon", 3);
    const coarse = measure("moon", 1);
    expect(fine.reading.text).toBe("2.564");
    expect(fine.n).toBe(4);
    expect(coarse.reading.text).toBe("2.6");
    expect(coarse.n).toBe(2);
    expect(coarse.quoted).toBe("3.9e+8");
    expect(fine.d).toBeCloseTo((C * 2.564) / 2, 0);
  });

  it("counts and rounds significant figures", () => {
    expect(sigFigs("0.2387")).toBe(4);
    expect(sigFigs("2.50")).toBe(3);
    expect(toSig(384369000, 3)).toBe("3.84e+8");
  });
});

describe("dimensions", () => {
  it("force = mass × acceleration and energy = force × length", () => {
    expect(dimEq(dimMul(DIM.mass, DIM.acceleration), DIM.force)).toBe(true);
    expect(dimEq(dimMul(DIM.force, DIM.length), DIM.energy)).toBe(true);
  });

  it("½mv² has the dimensions of energy; mv does not", () => {
    expect(dimEq(dimMul(DIM.mass, dimPow(DIM.velocity, 2)), DIM.energy)).toBe(true);
    expect(dimEq(dimMul(DIM.mass, DIM.velocity), DIM.energy)).toBe(false);
  });
});
