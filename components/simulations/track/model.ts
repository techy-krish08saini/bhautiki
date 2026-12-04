/**
 * A ball on a track: a drop of height h₀, then a hill of height h₁
 * (NCERT Class 11, Work, Energy and Power).
 *
 * Along the track (s = distance along it, θ = slope angle):
 *   m s̈ = −m g sinθ − μ m g cosθ · sign(ṡ)          gravity's component and kinetic friction
 *   K = ½ m v²,   U = m g y,   heat = ∫ μ m g cosθ |ds|
 *   Without friction K + U is constant, so v = √(2g(h₀ − y)) everywhere.
 * (The track is gentle, so the normal force is taken as m g cosθ.)
 */
export const G = 9.8;
export const LENGTH = 60; // m

export type TrackParams = { h0: number; h1: number; mu: number; m: number };

/** Height of the track at x (m) and its slope dy/dx. */
export function profile(p: TrackParams, x: number) {
  if (x <= 20) {
    return { y: (p.h0 * (1 + Math.cos((Math.PI * x) / 20))) / 2, dy: (-p.h0 * Math.PI * Math.sin((Math.PI * x) / 20)) / 40 };
  }
  if (x >= 25 && x <= 45) {
    const u = (2 * Math.PI * (x - 25)) / 20;
    return { y: (p.h1 * (1 - Math.cos(u))) / 2, dy: (p.h1 * Math.PI * Math.sin(u)) / 20 };
  }
  if (x >= 52) {
    // A rising end wall so the ball comes back.
    const u = Math.min(1, (x - 52) / 8);
    return { y: p.h0 * 1.2 * u * u, dy: (2 * p.h0 * 1.2 * u) / 8 };
  }
  return { y: 0, dy: 0 };
}

export type TrackState = { t: number; x: number; v: number; heat: number; stopped: boolean };

export const createTrackState = (): TrackState => ({ t: 0, x: 0.6, v: 0, heat: 0, stopped: false }); // just past the crest, so it rolls off at once;

/** Acceleration along the track (m/s²) at position x with speed v. */
function accel(p: TrackParams, x: number, v: number) {
  const { dy } = profile(p, x);
  const c = 1 / Math.sqrt(1 + dy * dy); // cosθ
  const s = dy * c; // sinθ
  const fric = Math.abs(v) > 1e-6 ? -Math.sign(v) * p.mu * G * c : 0;
  return { a: -G * s + fric, c };
}

/** Advance by dt with small midpoint steps. v is speed along the track (signed). */
export function stepTrack(p: TrackParams, st: TrackState, dt: number) {
  if (st.stopped) return;
  const n = Math.max(1, Math.ceil(dt / 0.002));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    const a1 = accel(p, st.x, st.v);
    const vm = st.v + 0.5 * h * a1.a;
    const xm = st.x + 0.5 * h * st.v * a1.c;
    const a2 = accel(p, xm, vm);
    const ds = h * vm; // distance along the track this step
    st.v += h * a2.a;
    st.x += ds * a2.c;
    st.heat += p.m * p.mu * G * a2.c * Math.abs(ds);
    st.t += h;
    if (st.x < 0) {
      st.x = 0;
      st.v = Math.abs(st.v);
    }
    // Static friction holds the ball once it is nearly still on a gentle enough slope.
    if (p.mu > 0 && Math.abs(st.v) < 0.03) {
      const { dy } = profile(p, st.x);
      if (Math.abs(dy) <= p.mu) {
        st.v = 0;
        st.stopped = true;
        return;
      }
    }
  }
}

export function energies(p: TrackParams, st: TrackState) {
  const { y } = profile(p, st.x);
  const K = 0.5 * p.m * st.v * st.v;
  const U = p.m * G * y;
  return { K, U, heat: st.heat, total: K + U + st.heat, y };
}
