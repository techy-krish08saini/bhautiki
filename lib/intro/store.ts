"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { sanitizeClass } from "@/lib/store/sanitize";
import { initialTasks, type TaskId, type TaskState, type Tasks } from "./readiness";

/** Shared state of the intro: what has loaded, what is hovered, sound. */
type IntroState = {
  tasks: Tasks;
  setTask: (id: TaskId, s: TaskState) => void;
  /** The physics object under the cursor, if any */
  hovered: string | null;
  setHovered: (id: string | null) => void;
  sound: boolean;
  setSound: (on: boolean) => void;
};

export const useIntro = create<IntroState>()((set) => ({
  tasks: initialTasks(),
  // A task finishes once: "done" or "skipped" is never overwritten (a late success after a timeout is ignored).
  setTask: (id, s) => set((st) => (st.tasks[id] !== "pending" ? st : { tasks: { ...st.tasks, [id]: s } })),
  hovered: null,
  setHovered: (id) => set({ hovered: id }),
  sound: false,
  setSound: (on) => set({ sound: on }),
}));

export type ClassChoice = "11" | "12";

/** The class a student picked in the intro, remembered on this device. */
export const useUniverse = create<{ cls: ClassChoice | null; choose: (c: ClassChoice) => void }>()(
  persist((set) => ({ cls: null, choose: (c) => set({ cls: c }) }), { name: "bhautiki:universe", merge: (saved, current) => ({ ...current, cls: sanitizeClass(saved) }) }),
);

/**
 * Values the cinematic timeline animates and the 3D scene reads every frame.
 * Plain mutable data (not React state): it changes 60 times a second.
 */
export const cinema = {
  /** Camera: distance from the black hole (in Schwarzschild radii), elevation and azimuth (rad) */
  dist: 46,
  elev: 0.13,
  azim: 0.55,
  /** How far the camera looks below the hole (rad): raises it into the upper part of the screen */
  tilt: 0.04,
  /** How much of the black hole exists, 0–1 (its shadow and the bending of light grow with it) */
  mass: 0,
  /** Accretion disk: visibility, brightness, spin rate */
  disk: 0,
  heat: 0.7,
  spin: 1,
  /** Star field and nebula brightness, 0–1 */
  stars: 0,
  /** Floating physics objects and dust, 0–1 */
  objects: 0,
  dust: 0,
  /** Extra screen shake / distortion during the dive, 0–1 */
  warp: 0,
  /** The journey after the dive: 1 while it plays; journey runs 0 → 7 (topic index + how far through it) */
  montage: 0,
  journey: 0,
};
export type Cinema = typeof cinema;

/** The resting view at the end of the intro: the floating objects are placed for it. */
export const FINAL_VIEW = { dist: 46, elev: 0.1, azim: 0.62, tilt: 0.2, fov: 42 };

/** Set by the intro when the student asks for less motion. */
export const motion = { reduced: false };
