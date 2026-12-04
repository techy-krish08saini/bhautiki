"use client";

import { useState } from "react";
import Scene, { createCapLive, type CapLive, type CapMode } from "./Scene";
import { plateState } from "./model";
import { bool, num, str, type ConceptProps, type SceneState } from "../types";
import type { ScrollState } from "@/components/scenes/PinnedScene";

/**
 * Concept scene for potential and capacitance, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode      "charge" | "conductor" | "plates"                default "charge"
 *   bring     boolean: scroll brings a test charge in from far away
 *   around    boolean: the test charge circles along one equipotential
 *   gradient  boolean: field arrows at three distances
 *   charge    boolean: scroll raises the battery from 0 to 12 V
 *   slab      boolean: scroll slides a dielectric slab (K) into the gap
 *   K         number, dielectric constant                         default 4
 *   pull      boolean: battery removed, scroll pulls the plates apart (2 → 6 mm)
 *   energy    boolean: show the energy density between the plates
 */
function drive(live: CapLive, sc: SceneState, st: ScrollState, dt: number) {
  const sp = st.reduced ? 1 : st.stepProgress;
  live.energy = bool(sc, "energy", false);
  // Point charge: bring a test charge in from 12 cm to 2 cm, or carry it round an equipotential.
  if (bool(sc, "bring", false)) {
    live.r = 12 - 10 * Math.min(1, sp * 1.2);
    live.a = 0.35;
  } else if (bool(sc, "around", false)) {
    live.r = 100 * (8.9875e9 * 1e-9) / 270; // the 270 V circle
    live.a += st.reduced ? 0 : dt * 0.6;
  } else live.r = 0;
  // Plates
  const pull = bool(sc, "pull", false);
  Object.assign(live.p, {
    A: 100,
    d: pull ? 2 + 4 * sp : 2,
    K: num(sc, "K", 4),
    slab: bool(sc, "slab", false) ? sp : 0,
    V0: bool(sc, "charge", false) ? 12 * sp : 12,
  });
  live.connected = !pull;
  if (pull) live.Qiso = plateState({ ...live.p, d: 2 }, true).Q;
}

export default function CapacitorConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(() => createCapLive({ A: 100, d: 2, K: 4, slab: 0, V0: 12 }));
  return (
    <Scene
      fill
      mode={str(s, "mode", "charge") as CapMode}
      gradient={bool(s, "gradient", false)}
      live={live}
      drive={(dt) => {
        const st = scroll.current;
        drive(live, steps[st.step]?.scene ?? {}, st, dt);
      }}
    />
  );
}
