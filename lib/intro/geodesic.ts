/**
 * The same light-path step the black hole shader uses (blackhole.glsl.ts),
 * in TypeScript so it can be tested.
 *
 * Units: Schwarzschild radius R_s = 1. Light is bent by
 *     a = −(3/2) h² r / |r|⁵,   h = |r × v| (conserved).
 * Known results it must reproduce:
 *   - photon sphere at r = 1.5;
 *   - light aimed with impact parameter b < 3√3/2 ≈ 2.598 is captured;
 *   - far from the hole, deflection ≈ 2 R_s / b (= 4GM/(c²b)).
 */

export type Vec3 = [number, number, number];

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};

export const CRITICAL_B = (3 * Math.sqrt(3)) / 2;

/** Trace a ray; returns whether it was captured and its final direction. */
export function trace(origin: Vec3, direction: Vec3, { mass = 1, steps = 4000, stepScale = 0.055 } = {}) {
  let pos: Vec3 = [...origin];
  let dir = norm(direction);
  const hv = cross(pos, dir);
  const h2 = dot(hv, hv);
  for (let i = 0; i < steps; i++) {
    const r = Math.hypot(...pos);
    const dt = Math.min(3, Math.max(0.002, stepScale * r));
    const k = (-1.5 * h2 * mass) / r ** 5;
    // velocity changes length slightly along the path: that is part of the equation, so it is not renormalised
    dir = [dir[0] + k * pos[0] * dt, dir[1] + k * pos[1] * dt, dir[2] + k * pos[2] * dt];
    pos = [pos[0] + dir[0] * dt, pos[1] + dir[1] * dt, pos[2] + dir[2] * dt];
    if (Math.hypot(...pos) < mass) return { captured: true, dir };
    if (Math.hypot(...pos) > 4000 && dot(pos, dir) > 0) break;
  }
  return { captured: false, dir: norm(dir) };
}

/** Deflection angle (radians) of a ray passing the hole with impact parameter b. */
export function deflection(b: number, stepScale = 0.01) {
  const { captured, dir } = trace([-2000, b, 0], [1, 0, 0], { steps: 200000, stepScale });
  return captured ? NaN : Math.atan2(-dir[1], dir[0]);
}
