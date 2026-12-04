"use client";

import { useState } from "react";
import Scene, { createYoungLive, type SlitMode, type YoungLive, type YoungMode } from "./Scene";
import { bool, num, str, type ConceptProps, type SceneState } from "../types";
import type { ScrollState } from "@/components/scenes/PinnedScene";

/**
 * Concept scene for wave optics, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode    "huygens" | "slits" | "polar"            default "slits"
 *   glass   boolean (huygens): fronts cross into glass and turn
 *   slits   "two" | "one" | "incoherent"             default "two"
 *   lambda  nm, default 550;  sweep: scroll from 400 to 700 nm
 *   d, D, a slit separation (mm), screen distance (m), slit width (mm)   defaults 0.5, 1, 0.05
 *   polar:  scroll turns the second polaroid from 0° to 90°
 */
function drive(live: YoungLive, sc: SceneState, st: ScrollState, dt: number) {
  const sp = st.reduced ? 1 : Math.min(1, st.stepProgress * 1.15);
  Object.assign(live.p, {
    lambda: bool(sc, "sweep", false) ? 400 + 300 * sp : num(sc, "lambda", 550),
    d: num(sc, "d", 0.5),
    D: num(sc, "D", 1),
    a: num(sc, "a", 0.05),
  });
  live.slits = str(sc, "slits", "two") as SlitMode;
  live.glass = bool(sc, "glass", false);
  live.theta = (Math.PI / 2) * (st.reduced ? 1 / 3 : sp);
  if (!st.reduced) live.phase += dt * 1.2;
}

export default function YoungConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(() => createYoungLive({ lambda: 550, d: 0.5, D: 1, a: 0.05 }));
  return (
    <Scene
      fill
      mode={str(s, "mode", "slits") as YoungMode}
      live={live}
      drive={(dt) => {
        const st = scroll.current;
        drive(live, steps[st.step]?.scene ?? {}, st, dt);
      }}
    />
  );
}
