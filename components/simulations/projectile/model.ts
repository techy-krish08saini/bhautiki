/**
 * Projectile motion without air resistance (NCERT Class 11, Motion in a Plane).
 * Launched from height h with speed u at angle θ above the horizontal.
 *
 *   x(t)  = (u cos θ) t                    [m]     no horizontal force
 *   y(t)  = h + (u sin θ) t − ½ g t²       [m]     constant downward g
 *   vₓ    = u cos θ                        [m/s]   constant
 *   v_y   = u sin θ − g t                  [m/s]
 *   T_F   = (u sin θ + √((u sin θ)² + 2gh)) / g      time of flight [s]
 *   H     = h + (u sin θ)² / 2g                      maximum height [m]
 *   R     = (u cos θ) T_F;  for h = 0: R = u² sin 2θ / g   range [m]
 *   y(x)  = h + x tan θ − g x² / (2u² cos² θ)          the path: a parabola
 */
export const G = 9.8; // m/s²

export type ProjectileParams = { u: number; theta: number; h: number }; // m/s, degrees, m

export type ProjectileState = {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  landed: boolean;
};

const rad = (deg: number) => (deg * Math.PI) / 180;

export const components = (p: ProjectileParams) => ({
  ux: p.u * Math.cos(rad(p.theta)),
  uy: p.u * Math.sin(rad(p.theta)),
});

export function timeOfFlight(p: ProjectileParams) {
  const { uy } = components(p);
  return (uy + Math.sqrt(uy * uy + 2 * G * p.h)) / G;
}

export const maxHeight = (p: ProjectileParams) => p.h + components(p).uy ** 2 / (2 * G);
export const timeToTop = (p: ProjectileParams) => components(p).uy / G;
export const range = (p: ProjectileParams) => components(p).ux * timeOfFlight(p);

/** Path height at horizontal distance x (m). */
export function pathY(p: ProjectileParams, x: number) {
  const th = rad(p.theta);
  return p.h + x * Math.tan(th) - (G * x * x) / (2 * p.u * p.u * Math.cos(th) ** 2);
}

export function createProjectileState(p: ProjectileParams): ProjectileState {
  const { ux, uy } = components(p);
  return { t: 0, x: 0, y: p.h, vx: ux, vy: uy, landed: false };
}

/** Exact state at time t (s), held at the landing point after T_F. */
export function projectileAt(p: ProjectileParams, t: number, out: ProjectileState): ProjectileState {
  const tf = timeOfFlight(p);
  const tt = Math.min(Math.max(t, 0), tf);
  const { ux, uy } = components(p);
  out.t = tt;
  out.x = ux * tt;
  out.y = Math.max(0, p.h + uy * tt - 0.5 * G * tt * tt);
  out.vx = ux;
  out.vy = uy - G * tt;
  out.landed = t >= tf;
  return out;
}
