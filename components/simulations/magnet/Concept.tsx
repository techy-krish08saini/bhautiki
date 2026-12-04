"use client";

import { useRef, useState } from "react";
import Scene, { EARTH_FIELD, createMagnetLive, type MagnetLive, type MagnetMode } from "./Scene";
import { stepNeedle, type SampleKind } from "./model";
import { bool, str, type ConceptProps, type SceneState } from "../types";
import type { ScrollState } from "@/components/scenes/PinnedScene";

/**
 * Concept scene for magnetism and matter, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode    "magnet" | "needle" | "earth"                           default "magnet"
 *   inside  boolean: show the field lines continuing inside the magnet
 *   earth   boolean: add the Earth's horizontal field
 *   sample  "none" | "dia" | "para" | "ferro" | "cycle" (scroll goes dia → para → ferro)
 *   needle: released at 70° from B on entering the step
 *   earth mode: scroll moves from the equator to 75° latitude
 */
const CYCLE: SampleKind[] = ["dia", "para", "ferro"];

function drive(live: MagnetLive, sc: SceneState, st: ScrollState, dt: number, c: { step: number }) {
  const sp = st.reduced ? 1 : Math.min(1, st.stepProgress * 1.15);
  const fresh = c.step !== st.step;
  c.step = st.step;
  live.inside = bool(sc, "inside", false);
  live.env.earth = bool(sc, "earth", false) ? EARTH_FIELD : 0;
  const s = str(sc, "sample", "none");
  live.env.sample.kind = s === "cycle" ? CYCLE[Math.min(2, Math.floor(sp * 3))] : (s as SampleKind);
  live.lat = ((st.reduced ? 50 : 75 * sp) * Math.PI) / 180;
  if (str(sc, "mode", "magnet") === "needle") {
    if (fresh) Object.assign(live.needle, { th: (70 * Math.PI) / 180, w: 0 });
    if (!st.reduced) for (let i = 0; i < 4; i++) stepNeedle(live.needle, 1, 0.12, 0.06, dt / 4);
    else live.needle.th = 0;
  }
}

export default function MagnetConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(createMagnetLive);
  const c = useRef({ step: -1 });
  return (
    <Scene
      fill
      mode={str(s, "mode", "magnet") as MagnetMode}
      live={live}
      drive={(dt) => {
        const st = scroll.current;
        drive(live, steps[st.step]?.scene ?? {}, st, dt, c.current);
      }}
    />
  );
}
