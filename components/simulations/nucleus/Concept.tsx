"use client";

import { useState } from "react";
import Scene, { type NucleusLive, type NucleusMode } from "./Scene";
import type { Reaction } from "./model";
import { str, type ConceptProps } from "../types";

/**
 * Concept scene for nuclei, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode      "nucleus" | "size" | "defect" | "curve" | "react"   default "nucleus"
 *   sel       nuclide key, e.g. "C12", "He4", "Fe56", "U235"       default "C12"
 *   reaction  "fission" | "fusion"; "both": scroll shows fission, then fusion
 *   react:    scroll plays the reaction
 */
function setProg(live: NucleusLive, v: number) {
  live.prog = v;
}

export default function NucleusConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState<NucleusLive>(() => ({ prog: 0 }));
  const [half, setHalf] = useState(0);
  const both = str(s, "reaction", "fission") === "both";
  const reaction: Reaction = both ? (half ? "fusion" : "fission") : (str(s, "reaction", "fission") as Reaction);
  return (
    <Scene
      fill
      mode={str(s, "mode", "nucleus") as NucleusMode}
      sel={str(s, "sel", "C12")}
      reaction={reaction}
      live={live}
      drive={() => {
        const st = scroll.current;
        const sc = steps[st.step]?.scene ?? {};
        const sp = st.reduced ? 1 : Math.min(1, st.stepProgress * 1.1);
        if (str(sc, "reaction", "fission") === "both") {
          // first half of the step: fission; second half: fusion
          const h = sp < 0.5 ? 0 : 1;
          if (h !== half) setHalf(h);
          setProg(live, st.reduced ? 1 : Math.min(1, ((sp % 0.5) / 0.5) * 1.15));
        } else setProg(live, sp);
      }}
    />
  );
}
