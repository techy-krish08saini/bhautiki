/**
 * The landing storyboard. Scroll progress p (0 → 1) maps to six stages.
 * Each stage teaches one idea; transitions are blends of real simulations.
 */
export const STAGES = [
  { id: "motion", label: "Motion", from: 0, to: 0.1, still: 0.05 },
  { id: "oscillation", label: "Oscillation", from: 0.1, to: 0.25, still: 0.22 },
  { id: "gravitation", label: "Gravitation", from: 0.25, to: 0.45, still: 0.42 },
  { id: "field", label: "Field", from: 0.45, to: 0.65, still: 0.63 },
  { id: "wave", label: "Wave", from: 0.65, to: 0.85, still: 0.8 },
  { id: "choose", label: "Choose", from: 0.85, to: 1, still: 0.97 },
] as const;

export const stageAt = (p: number) => {
  for (let i = STAGES.length - 1; i >= 0; i--) if (p >= STAGES[i].from) return i;
  return 0;
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Smoothstep from a to b. */
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Blend factors, each 0 → 1, derived from progress. */
export function mix(p: number) {
  return {
    amp: smooth(0.1, 0.22, p), // pendulum swings wider
    orbit: smooth(0.27, 0.35, p), // string → gravity, swing → orbit
    field: smooth(0.45, 0.5, p), // orbit fades, field lines appear
    charge: smooth(0.5, 0.54, p), // mass → +q, arrows flip outward
    dipole: smooth(0.54, 0.62, p), // −q slides in
    wave: smooth(0.65, 0.7, p), // +q oscillates, wave leaves it
    flat: smooth(0.86, 0.96, p), // wave flattens into a rule
  };
}

/** Numbers the scene writes and the DOM readouts read, every frame. */
export type Live = {
  th0Deg: number; // pendulum amplitude, degrees
  Tmeasured: number; // measured period, s
  Tformula: number; // 2π√(L/g), s
  A1: number; // area of the last completed sector
  A2: number; // area of the one before
  sectorDt: number; // time per sector, s
  r: number; // distance between charges
};

export type LandingState = { p: number; reduced: boolean; live: Live };

export function createLandingState(): LandingState {
  return {
    p: 0,
    reduced: false,
    live: { th0Deg: 0, Tmeasured: 0, Tformula: 0, A1: 0, A2: 0, sectorDt: 0, r: 0 },
  };
}
