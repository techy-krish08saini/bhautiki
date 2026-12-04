import { create } from "zustand";

/**
 * One store per simulation. Holds the variables the student controls
 * (params), which layers are visible, and play state.
 *
 * Time and live physical state do NOT live in React state: they change
 * every frame. They live in `clock` and in the sim's own mutable state
 * object, which scenes and readouts read directly.
 */
export type Params = Record<string, number | boolean | string>;

export type SimState<P extends Params, L extends string> = {
  params: P;
  defaults: P;
  layers: Record<L, boolean>;
  playing: boolean;
  slowMo: boolean;
  /** Increments on reset so loops can re-initialise. */
  resetKey: number;
  /** Mutable, non-reactive simulation clock in seconds. */
  clock: { t: number };
  setParam: <K extends keyof P>(key: K, value: P[K]) => void;
  setLayer: (key: L, on: boolean) => void;
  setPlaying: (on: boolean) => void;
  togglePlaying: () => void;
  setSlowMo: (on: boolean) => void;
  reset: () => void;
};

/** Slow motion plays at a quarter of real time. */
export const SLOW_MO = 0.25;

export function createSimStore<P extends Params, L extends string>(
  defaults: P,
  layers: Record<L, boolean>,
  options: { resetParamsOnReset?: boolean } = {},
) {
  return create<SimState<P, L>>()((set, get) => ({
    params: { ...defaults },
    defaults,
    layers: { ...layers },
    playing: true,
    slowMo: false,
    resetKey: 0,
    clock: { t: 0 },
    setParam: (key, value) => set((s) => ({ params: { ...s.params, [key]: value } })),
    setLayer: (key, on) => set((s) => ({ layers: { ...s.layers, [key]: on } })),
    setPlaying: (on) => set({ playing: on }),
    togglePlaying: () => set((s) => ({ playing: !s.playing })),
    setSlowMo: (on) => set({ slowMo: on }),
    reset: () => {
      get().clock.t = 0;
      set((s) => ({
        resetKey: s.resetKey + 1,
        playing: true,
        params: options.resetParamsOnReset ? { ...s.defaults } : s.params,
      }));
    },
  }));
}

export type SimStore<P extends Params, L extends string> = ReturnType<
  typeof createSimStore<P, L>
>;
