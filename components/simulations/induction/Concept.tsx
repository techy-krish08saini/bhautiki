"use client";

import { useRef, useState } from "react";
import Scene from "./Scene";
import { coilAt, createCoilState, type CoilParams, type Motion } from "./model";
import { bool, num, str, type ConceptProps, type SceneState } from "../types";

/**
 * Concept scene for electromagnetic induction, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   motion   "still" | "push" | "pull" | "oscillate" | "spin"     default "still"
 *   speed    number, m/s (rev/s for spin)                          default 0.5
 *   turns    number                                                default 200
 *   flip     boolean, magnet reversed                              default false
 */
const paramsFor = (s: SceneState): CoilParams => ({
  N: num(s, "turns", 200),
  m: 5,
  speed: num(s, "speed", 0.5),
  flip: bool(s, "flip", false),
  motion: str(s, "motion", "still") as Motion,
});

export default function InductionConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(createCoilState);
  const c = useRef({ t: 0, step: -1 });
  return (
    <Scene
      fill
      p={paramsFor(s)}
      live={live}
      drive={(dt) => {
        const st = scroll.current;
        if (c.current.step !== st.step) {
          c.current.step = st.step;
          c.current.t = 0;
        }
        const pp = paramsFor(steps[st.step]?.scene ?? {});
        if (!st.reduced) c.current.t += dt;
        // Reduced motion: a still frame mid-way, where the EMF is visible.
        coilAt(pp, st.reduced ? 0.12 : c.current.t, live);
      }}
    />
  );
}
