import { describe, expect, it } from "vitest";
import { IS, depletionWidth, diodeCurrent, intrinsic, rectify, thermalVoltage } from "./model";

describe("semiconductors", () => {
  it("V_T = kT/e ≈ 25.9 mV at 300 K", () => {
    expect(thermalVoltage(300) * 1000).toBeCloseTo(25.85, 1);
  });

  it("forward: a few mA at 0.7 V, and every 60 mV multiplies the current by about 10", () => {
    const I = diodeCurrent(0.7);
    expect(I * 1000).toBeGreaterThan(1);
    expect(I * 1000).toBeLessThan(10);
    expect(diodeCurrent(0.76) / diodeCurrent(0.7)).toBeCloseTo(10.2, 0);
  });

  it("reverse: only the tiny saturation current, −I_s", () => {
    expect(diodeCurrent(-5)).toBeCloseTo(-IS, 25);
  });

  it("the depletion layer narrows in forward bias and widens in reverse", () => {
    expect(depletionWidth(0.5)).toBeLessThan(depletionWidth(0));
    expect(depletionWidth(-5)).toBeGreaterThan(depletionWidth(0));
    expect(depletionWidth(-0.7 * 3) / depletionWidth(0)).toBeCloseTo(2, 10);
  });

  it("silicon's intrinsic carriers about double for every 10 K near room temperature", () => {
    const r = intrinsic(310) / intrinsic(300);
    expect(r).toBeGreaterThan(1.8);
    expect(r).toBeLessThan(2.3);
    expect(intrinsic(300, 5.5)).toBeLessThan(intrinsic(300) * 1e-30); // an insulator: none
  });

  it("rectifiers: half-wave blocks the negative half; a bridge flips it", () => {
    expect(rectify("half", -5)).toBe(0);
    expect(rectify("half", 5)).toBeCloseTo(4.3, 10);
    expect(rectify("full", -5)).toBeCloseTo(3.6, 10);
    expect(rectify("full", 5)).toBeCloseTo(3.6, 10);
  });
});
