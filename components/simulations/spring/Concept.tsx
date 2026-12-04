"use client";

import { useRef, useState } from "react";
import SpringScene from "./Scene";
import { createSpringState, period, springAt, springHeld } from "./model";
import { bool, num, str, type ConceptProps } from "../types";

/**
 * Concept scene for the spring–mass system, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode      "rest" | "pull" | "release"   default "rest"
 *   amplitude number, metres                  default 0.3
 *   mass      number, kg                      default 1
 *   k         number, N/m                     default 20
 *   velocity  boolean, show v                 default true
 *   force     boolean, show F                 default true
 *
 * "pull" scrubs the block from x = 0 to x = A as the step scrolls (F = −kx
 * grows with it). "release" runs x = A cos ωt in real time.
 */
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);

export default function SpringConcept({ steps, active, scroll }: ConceptProps) {
  const [live] = useState(createSpringState);
  const clockRef = useRef({ t: 0, step: -1 });
  const s = steps[active]?.scene ?? {};

  return (
    <SpringScene
      fill
      live={live}
      layers={{ velocity: bool(s, "velocity", true), force: bool(s, "force", true) }}
      drive={(dt) => {
        const st = scroll.current;
        const clock = clockRef.current;
        const scene = steps[st.step]?.scene ?? {};
        const p = { m: num(scene, "mass", 1), k: num(scene, "k", 20), A: num(scene, "amplitude", 0.3) };
        const mode = str(scene, "mode", "rest");
        if (clock.step !== st.step) {
          clock.step = st.step;
          clock.t = 0; // each release starts from x = A
        }
        if (mode === "pull") springHeld(p, p.A * easeOut(st.stepProgress), live); // F = −kx
        else if (mode === "release") {
          if (st.reduced) springAt(p, period(p) / 4, live); // still: passing x = 0 at top speed
          else springAt(p, (clock.t += dt), live); // x = A cos ωt
        } else springHeld(p, 0, live);
      }}
    />
  );
}
