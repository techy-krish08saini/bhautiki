"use client";

import { useState } from "react";
import Scene, { createDiodeLive, stepCarriers, wanderAll, type DiodeLive, type DiodeMode, type Dope } from "./Scene";
import { intrinsic, type Rectifier } from "./model";
import { bool, num, str, type ConceptProps, type SceneState } from "../types";
import type { ScrollState } from "@/components/scenes/PinnedScene";

/**
 * Concept scene for semiconductors, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode   "bands" | "crystal" | "junction" | "rectifier"        default "junction"
 *   dope   "none" | "n" | "p" (crystal)                          default "none"
 *   heat   boolean: scroll warms pure silicon 280 → 340 K (more pairs)
 *   V      junction voltage, V                                   default 0
 *   ramp   "forward" (0 → 0.75 V) | "reverse" (0 → −5 V)
 *   kind   "half" | "full"; "cycle": scroll shows half-wave, then full-wave
 */
function drive(live: DiodeLive, sc: SceneState, st: ScrollState, dt: number) {
  const sp = st.reduced ? 1 : Math.min(1, st.stepProgress * 1.15);
  const ramp = str(sc, "ramp", "");
  live.V = ramp === "forward" ? 0.75 * sp : ramp === "reverse" ? -5 * sp : num(sc, "V", 0);
  const T = bool(sc, "heat", false) ? 280 + 60 * sp : 300;
  live.pairs = Math.max(1, Math.min(14, Math.round(3 * (intrinsic(T) / intrinsic(300)))));
  if (st.reduced) return;
  live.phase += dt * 0.4;
  if (str(sc, "mode", "junction") === "crystal") wanderAll(live, dt);
  else stepCarriers(live, dt);
}

const kindFor = (sc: SceneState, sp: number): Rectifier => {
  const k = str(sc, "kind", "half");
  return k === "cycle" ? (sp < 0.5 ? "half" : "full") : (k as Rectifier);
};

export default function DiodeConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(createDiodeLive);
  const [kind, setKind] = useState<Rectifier>(() => kindFor(s, 0));
  return (
    <Scene
      fill
      mode={str(s, "mode", "junction") as DiodeMode}
      dope={str(s, "dope", "none") as Dope}
      kind={kind}
      live={live}
      drive={(dt) => {
        const st = scroll.current;
        const sc = steps[st.step]?.scene ?? {};
        drive(live, sc, st, dt);
        const k = kindFor(sc, st.reduced ? 1 : st.stepProgress);
        if (k !== kind) setKind(k);
      }}
    />
  );
}
