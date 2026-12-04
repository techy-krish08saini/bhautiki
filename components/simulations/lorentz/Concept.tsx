"use client";

import { useRef, useState } from "react";
import Scene, { advanceParticle, createLorentzLive, setSpeed, type LorentzLive, type LorentzMode } from "./Scene";
import { launch, loopTorque, stepLoop } from "./model";
import { bool, num, str, type ConceptProps, type SceneState } from "../types";
import type { ScrollState } from "@/components/scenes/PinnedScene";

/**
 * Concept scene for moving charges and magnetism, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode      "particle" | "wire" | "field" | "parallel" | "loop"   default "particle"
 *   v, theta, B, E    particle (×10⁵ m/s, °, T, kV/m)                defaults 1, 90, 0.05, 0
 *   fromRest  boolean: scroll raises the speed from zero (no motion, no force)
 *   I         current, A                                             default 5 (20 for parallel)
 *   ramp      boolean: scroll raises the current from zero (wire)
 *   ampere    boolean: scroll walks a loop round the wire, adding up B·dl
 *   closer    boolean: scroll brings the parallel wires from 14 cm to 7 cm
 *   opposite  boolean: the second wire's current is reversed
 */
function drive(live: LorentzLive, sc: SceneState, st: ScrollState, dt: number, c: { step: number }) {
  const sp = st.reduced ? 1 : Math.min(1, st.stepProgress * 1.2);
  const mode = str(sc, "mode", "particle");
  const fresh = c.step !== st.step;
  c.step = st.step;
  if (mode === "particle") {
    Object.assign(live.p, { v: num(sc, "v", 1), theta: num(sc, "theta", 90), B: num(sc, "B", 0.05), E: num(sc, "E", 0), sign: 1 });
    if (fresh) Object.assign(live.s, launch(live.p));
    if (bool(sc, "fromRest", false)) setSpeed(live, live.p.v * sp);
    if (!st.reduced) advanceParticle(live, dt);
  }
  live.I = num(sc, "I", mode === "parallel" ? 20 : 5) * (bool(sc, "ramp", false) ? sp : 1);
  live.amp = bool(sc, "ampere", false) ? sp : 0;
  live.d = (bool(sc, "closer", false) ? 14 - 7 * sp : 14) * 0.1;
  if (mode === "loop") {
    if (fresh) Object.assign(live.loop, { th: 1.45, w: 0 });
    if (!st.reduced) for (let i = 0; i < 4; i++) stepLoop(live.loop, loopTorque(50, 1, 0.01, 0.2, 1), 0.02, 0.012, dt / 4);
  }
}

export default function LorentzConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(() => createLorentzLive({ v: 1, theta: 90, B: 0.05, E: 0, sign: 1 }));
  const c = useRef({ step: -1 });
  return (
    <Scene
      fill
      mode={str(s, "mode", "particle") as LorentzMode}
      ampere={bool(s, "ampere", false)}
      opposite={bool(s, "opposite", false)}
      live={live}
      drive={(dt) => {
        const st = scroll.current;
        drive(live, steps[st.step]?.scene ?? {}, st, dt, c.current);
      }}
    />
  );
}
