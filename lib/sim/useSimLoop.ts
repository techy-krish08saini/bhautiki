"use client";

import { useEffect, useRef, type RefObject } from "react";
import { SLOW_MO, type Params, type SimStore } from "./store";

/**
 * Drives a simulation from requestAnimationFrame, independent of any canvas.
 * This keeps readouts, graphs and the 2D fallback working when WebGL is
 * unavailable, and lets the 3D scene be a pure view of the state.
 *
 * - dt is clamped to 1/30 s so a background tab doesn't explode the integrator.
 * - Slow motion scales dt by SLOW_MO.
 * - The loop pauses while `el` is off screen.
 */
export function useSimLoop<P extends Params, L extends string>(
  store: SimStore<P, L>,
  step: (t: number, dt: number, params: P) => void,
  options: { el?: RefObject<HTMLElement | null>; onReset?: (params: P) => void } = {},
) {
  const stepRef = useRef(step);
  const resetRef = useRef(options.onReset);
  useEffect(() => {
    stepRef.current = step;
    resetRef.current = options.onReset;
  });

  useEffect(() => {
    let raf = 0;
    let last = 0;
    let visible = true;
    let lastReset = store.getState().resetKey;
    resetRef.current?.(store.getState().params);
    // Paint the initial state once, even if paused.
    stepRef.current(store.getState().clock.t, 0, store.getState().params);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const s = store.getState();
      if (s.resetKey !== lastReset) {
        lastReset = s.resetKey;
        resetRef.current?.(s.params);
        stepRef.current(0, 0, s.params);
      }
      const real = last ? Math.min((now - last) / 1000, 1 / 30) : 0;
      last = now;
      if (!visible || !s.playing) return;
      const dt = real * (s.slowMo ? SLOW_MO : 1);
      s.clock.t += dt;
      stepRef.current(s.clock.t, dt, s.params);
    };
    raf = requestAnimationFrame(frame);

    let io: IntersectionObserver | undefined;
    const el = options.el?.current;
    if (el) {
      io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        last = 0;
      });
      io.observe(el);
    }
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);
}
