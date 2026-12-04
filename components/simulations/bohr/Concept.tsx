"use client";

import { useState } from "react";
import Scene, { createBohrLive, type BohrLive, type BohrMode, type Levels } from "./Scene";
import { bool, num, str, type ConceptProps, type SceneState } from "../types";
import type { ScrollState } from "@/components/scenes/PinnedScene";

/**
 * Concept scene for atoms, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode    "rutherford" | "spiral" | "orbits" | "ladder" | "both"   default "ladder"
 *   n       orbit shown (orbits view)                                 default 3
 *   climb   boolean: scroll steps the orbit from n = 1 to 4
 *   nu, nl  the jump shown                                            defaults 3, 2
 *   series  a level number: every jump ending there; "cycle": scroll goes Lyman → Balmer → Paschen
 */
const levelsFor = (sc: SceneState, sp: number): Levels => {
  const s = sc.series;
  return { nu: num(sc, "nu", 3), nl: num(sc, "nl", 2), series: s === "cycle" ? 1 + Math.min(2, Math.floor(sp * 3)) : num(sc, "series", 0) };
};
const same = (a: Levels, b: Levels) => a.nu === b.nu && a.nl === b.nl && a.series === b.series;

function drive(live: BohrLive, sc: SceneState, st: ScrollState, dt: number) {
  const sp = st.reduced ? 1 : Math.min(1, st.stepProgress * 1.15);
  const lv = levelsFor(sc, sp);
  Object.assign(live, lv);
  live.n = bool(sc, "climb", false) ? 1 + Math.min(3, Math.floor(sp * 4)) : num(sc, "n", 3);
  if (!st.reduced) live.t += dt;
  return lv;
}

export default function BohrConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(createBohrLive);
  // The ladder's arrows are drawn from React state; scrolling can change the series within a step.
  const [lv, setLv] = useState<Levels>(() => levelsFor(s, 0));
  return (
    <Scene
      fill
      mode={str(s, "mode", "ladder") as BohrMode}
      live={live}
      levels={lv}
      drive={(dt) => {
        const st = scroll.current;
        const next = drive(live, steps[st.step]?.scene ?? {}, st, dt);
        if (!same(next, lv)) setLv(next);
      }}
    />
  );
}
