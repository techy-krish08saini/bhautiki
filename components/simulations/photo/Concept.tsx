"use client";

import { useState } from "react";
import Scene, { createPhotoLive, stepPhoto, type PhotoLive, type PhotoMode } from "./Scene";
import type { Metal } from "./model";
import { num, str, type ConceptProps, type SceneState } from "../types";
import type { ScrollState } from "@/components/scenes/PinnedScene";

/**
 * Concept scene for the dual nature of radiation and matter, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode       "cell" | "debroglie"                          default "cell"
 *   metal      "Cs" | "K" | "Na" | "Ca" | "Cu"                default "Na"
 *   f          frequency, 10¹⁴ Hz                             default 10
 *   intensity  %                                              default 60
 *   V          collector voltage, V                           default 2
 *   ramp       "f" (4 → 10), "V" (0 → −2.5 V), "intensity" (10 → 100 %), "kV" (50 → 400 V, de Broglie)
 */
function drive(live: PhotoLive, sc: SceneState, st: ScrollState, dt: number) {
  const sp = st.reduced ? 1 : Math.min(1, st.stepProgress * 1.15);
  const ramp = str(sc, "ramp", "");
  Object.assign(live.p, {
    metal: str(sc, "metal", "Na") as Metal,
    f: ramp === "f" ? 4 + 6 * sp : num(sc, "f", 10),
    intensity: ramp === "intensity" ? 10 + 90 * sp : num(sc, "intensity", 60),
    V: ramp === "V" ? -2.5 * sp : num(sc, "V", 2),
  });
  live.kV = ramp === "kV" ? 50 + 350 * sp : 100;
  if (!st.reduced) stepPhoto(live, dt);
}

export default function PhotoConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(() => createPhotoLive({ metal: "Na", f: 10, intensity: 60, V: 2 }));
  return (
    <Scene
      fill
      mode={str(s, "mode", "cell") as PhotoMode}
      live={live}
      drive={(dt) => {
        const st = scroll.current;
        drive(live, steps[st.step]?.scene ?? {}, st, dt);
      }}
    />
  );
}
