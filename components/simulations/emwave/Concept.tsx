"use client";

import { useState } from "react";
import Scene, { createEmLive, type EmLive, type EmMode } from "./Scene";
import { bool, num, str, type ConceptProps, type SceneState } from "../types";
import type { ScrollState } from "@/components/scenes/PinnedScene";

/**
 * Concept scene for electromagnetic waves, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode    "wave" | "capacitor"                       default "wave"
 *   f       frequency, Hz                              default 5.5 × 10¹⁴ (green light)
 *   grow    boolean: scroll brings in B alongside E
 *   sweep   boolean: scroll sweeps from radio (10⁶ Hz) to gamma rays (10²⁰ Hz)
 *   capacitor: the plates charge over and over
 */
function drive(live: EmLive, sc: SceneState, st: ScrollState, dt: number) {
  const sp = st.reduced ? 1 : Math.min(1, st.stepProgress * 1.15);
  live.f = bool(sc, "sweep", false) ? 10 ** (6 + 14 * sp) : num(sc, "f", 5.5e14);
  live.bAmount = bool(sc, "grow", false) ? sp : 1;
  if (!st.reduced) {
    live.phase += dt / 1.2;
    live.q = (live.q + dt / 3) % 1;
  } else live.q = 0.7;
}

export default function EmConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(() => createEmLive());
  return (
    <Scene
      fill
      mode={str(s, "mode", "wave") as EmMode}
      live={live}
      drive={(dt) => {
        const st = scroll.current;
        drive(live, steps[st.step]?.scene ?? {}, st, dt);
      }}
    />
  );
}
