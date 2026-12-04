/**
 * A car braking on a straight road (NCERT Class 11, Motion in a Straight Line).
 * Two phases, each with constant acceleration, so the equations of motion are exact.
 *
 *   Reaction, 0 ≤ t < t_r:     a = 0,      v = u,              x = u t
 *   Braking, after t_r:        a = −b,     v = u − b (t − t_r),  x = u t_r + u(t − t_r) − ½ b (t − t_r)²
 *   Stops at t_s = t_r + u/b, after   d = u t_r + u²/2b                         [m]
 *
 * Free fall from a height h (the chapter's last idea):
 *   y = h − ½ g t²,  v = −g t,  lands at t = √(2h/g)
 */
export const G = 9.8; // m/s²

export type CarParams = {
  u: number; // initial speed, m/s
  tr: number; // reaction time, s
  b: number; // braking deceleration (size), m/s²
};

export type CarState = { t: number; x: number; v: number; a: number; phase: "react" | "brake" | "stopped" };

export const reactionDistance = (p: CarParams) => p.u * p.tr;
export const brakingDistance = (p: CarParams) => (p.u * p.u) / (2 * p.b);
export const stoppingDistance = (p: CarParams) => reactionDistance(p) + brakingDistance(p);
export const stopTime = (p: CarParams) => p.tr + p.u / p.b;

export function carAt(p: CarParams, t: number, out: CarState): CarState {
  out.t = t;
  if (t < p.tr) {
    out.x = p.u * t;
    out.v = p.u;
    out.a = 0;
    out.phase = "react";
  } else if (t < stopTime(p)) {
    const s = t - p.tr;
    out.x = p.u * p.tr + p.u * s - 0.5 * p.b * s * s;
    out.v = p.u - p.b * s;
    out.a = -p.b;
    out.phase = "brake";
  } else {
    out.x = stoppingDistance(p);
    out.v = 0;
    out.a = 0;
    out.phase = "stopped";
  }
  return out;
}

export function createCarState(): CarState {
  return { t: 0, x: 0, v: 0, a: 0, phase: "react" };
}

/** Free fall from rest at height h (m). Returns height above ground and velocity (up positive). */
export function fallAt(h: number, t: number) {
  const tl = Math.sqrt((2 * h) / G);
  const tt = Math.min(t, tl);
  return { y: h - 0.5 * G * tt * tt, v: -G * tt, landed: t >= tl, tLand: tl };
}
