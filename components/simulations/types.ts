import type { RefObject } from "react";
import type { ScrollState } from "@/components/scenes/PinnedScene";

/** Scene state for one concept step, from the chapter JSON ("scene": {...}). */
export type SceneState = Record<string, number | boolean | string>;

/**
 * Props every simulation's Concept scene receives. The scene reads
 * `steps[active]` for what to show and `scroll.current.stepProgress`
 * (0 → 1 within the step) to animate the one new idea of that step.
 */
export type ConceptProps = {
  steps: { id: string; scene: SceneState }[];
  active: number;
  scroll: RefObject<ScrollState>;
};

export const num = (s: SceneState, k: string, d: number) => (typeof s[k] === "number" ? (s[k] as number) : d);
export const bool = (s: SceneState, k: string, d: boolean) => (typeof s[k] === "boolean" ? (s[k] as boolean) : d);
export const str = (s: SceneState, k: string, d: string) => (typeof s[k] === "string" ? (s[k] as string) : d);
