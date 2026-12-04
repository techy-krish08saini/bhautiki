"use client";

import { useState } from "react";
import Scene, { SCREEN_OMEGA, createLcrLive, type LcrLive, type LcrMode } from "./Scene";
import { analyse, resonance } from "./model";
import { bool, num, str, type ConceptProps, type SceneState } from "../types";
import type { ScrollState } from "@/components/scenes/PinnedScene";

/**
 * Concept scene for alternating current, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode   "phasor" | "transformer"                               default "phasor"
 *   parts  "V" (source only) | "R" | "L" | "C" | "RLC"             default "R"
 *   f      frequency, Hz                                          default 100
 *   sweep  boolean: scroll sweeps f from 60 to 300 Hz through resonance (159 Hz)
 *   rms    boolean: mark the rms level on the voltage wave
 *   transformer: scroll raises N_s from 250 to 2000 turns (N_p = 1000)
 * Values: 10 V rms, R = 10 Ω, L = 100 mH, C = 10 µF.
 */
function drive(live: LcrLive, sc: SceneState, st: ScrollState, dt: number) {
  const sp = st.reduced ? 1 : Math.min(1, st.stepProgress * 1.15);
  const parts = str(sc, "parts", "R");
  const only = parts === "L" || parts === "C";
  Object.assign(live.p, {
    V: 10,
    R: only ? 1e-3 : 10,
    L: 100,
    C: 10,
    useL: parts === "L" || parts === "RLC",
    useC: parts === "C" || parts === "RLC",
    f: bool(sc, "sweep", false) ? 60 + 240 * sp : num(sc, "f", 100),
  });
  live.showI = parts !== "V";
  live.rms = bool(sc, "rms", false);
  // Full radius: the resonant current for RLC, otherwise this circuit's own peak current
  live.Iref = parts === "RLC" ? analyse({ ...live.p, f: resonance(live.p) }).I0 : analyse(live.p).I0;
  live.Ns = 250 + 1750 * sp;
  if (!st.reduced) live.theta += SCREEN_OMEGA * dt;
  else live.theta = Math.PI / 3;
}

export default function LcrConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(() => createLcrLive({ V: 10, f: 100, R: 10, L: 100, C: 10, useL: false, useC: false }));
  return (
    <Scene
      fill
      mode={str(s, "mode", "phasor") as LcrMode}
      live={live}
      drive={(dt) => {
        const st = scroll.current;
        drive(live, steps[st.step]?.scene ?? {}, st, dt);
      }}
    />
  );
}
