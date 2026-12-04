"use client";

import { useSyncExternalStore } from "react";

/**
 * Device tier decides render quality.
 * - high: DPR up to 2, full particle counts
 * - mid:  DPR up to 1.5
 * - low:  DPR 1, no antialias, reduced counts (phones, weak CPUs)
 * - none: no WebGL, use the 2D fallback
 */
export type Tier = "high" | "mid" | "low" | "none";

let cached: Tier | null = null;

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function detectTier(): Tier {
  if (cached) return cached;
  if (!hasWebGL()) return (cached = "none");
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? 8;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  if (coarse || cores <= 4 || mem <= 4) cached = "low";
  else if (cores <= 8) cached = "mid";
  else cached = "high";
  return cached;
}

/** Multiplier for particle / line counts. */
export const tierScale: Record<Tier, number> = { high: 1, mid: 0.75, low: 0.4, none: 0 };
export const tierDpr: Record<Tier, [number, number]> = {
  high: [1, 2],
  mid: [1, 1.5],
  low: [1, 1],
  none: [1, 1],
};

const noop = () => () => {};

/** "pending" during SSR and the first client render. */
export function useDeviceTier(): Tier | "pending" {
  return useSyncExternalStore(noop, detectTier, () => "pending" as const);
}

function subscribeCoarse(cb: () => void) {
  const mq = window.matchMedia("(pointer: coarse)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

export function useCoarsePointer() {
  return useSyncExternalStore(
    subscribeCoarse,
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );
}
