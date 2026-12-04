"use client";

import { useState } from "react";
import Scene, { createCircuitLive, type CircuitLive, type CircuitMode } from "./Scene";
import { balancedS } from "./model";
import { num, str, type ConceptProps, type SceneState } from "../types";
import type { ScrollState } from "@/components/scenes/PinnedScene";

/**
 * Concept scene for current electricity, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode   "single" | "parallel" | "bridge" | "wire"           default "single"
 *   eps, r, R1, R2, R3, R4   circuit values (V, Ω)          defaults 6, 1, 5, 10, 15, 20
 *   ramp   what scrolling changes:
 *          "eps"     the emf rises from 0
 *          "stretch" R1 doubles (the wire is stretched to twice its length)
 *          "load"    R1 falls from 20 Ω to 1 Ω (more current, lower terminal voltage)
 *          "balance" S moves from twice its balance value to balance
 *          "field"   (wire) the field is switched on
 */
function drive(live: CircuitLive, sc: SceneState, st: ScrollState) {
  const sp = st.reduced ? 1 : Math.min(1, st.stepProgress * 1.2);
  const ramp = str(sc, "ramp", "");
  const p = { eps: num(sc, "eps", 6), r: num(sc, "r", 1), R1: num(sc, "R1", 5), R2: num(sc, "R2", 10), R3: num(sc, "R3", 15), R4: num(sc, "R4", 20) };
  if (ramp === "eps") p.eps *= sp;
  if (ramp === "stretch") p.R1 *= 1 + sp;
  if (ramp === "load") p.R1 = 20 - 19 * sp;
  if (ramp === "balance") p.R4 = balancedS(p) * (2 - sp);
  Object.assign(live.p, p);
  live.field = ramp === "field" ? sp : str(sc, "mode", "single") === "wire" ? 1 : 0;
}

export default function CircuitConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(() => createCircuitLive({ eps: 6, r: 1, R1: 5, R2: 10, R3: 15, R4: 20 }));
  return (
    <Scene
      fill
      mode={str(s, "mode", "single") as CircuitMode}
      live={live}
      drive={() => {
        const st = scroll.current;
        drive(live, steps[st.step]?.scene ?? {}, st);
      }}
    />
  );
}
