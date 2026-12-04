"use client";

import { useRef, useState } from "react";
import Scene, { type WireLive } from "./Scene";
import { createWire, limits, load, type MaterialId, type WireParams } from "./model";
import { num, str, type ConceptProps, type SceneState } from "../types";

const fresh = (): WireLive => ({ ...createWire(), F: 0, brokeAt: 0, t: 0 });
function restart(w: WireLive) {
  Object.assign(w, fresh());
}
function apply(w: WireLive, p: WireParams, F: number, dt: number) {
  w.t += dt;
  w.F = F;
  const was = w.broken;
  load(p, w, F);
  if (w.broken && !was) w.brokeAt = w.t;
}

/**
 * Concept scene for stress and strain, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   material   "steel" | "copper" | "aluminium"                        default "steel"
 *   from, to   load as a fraction of the breaking load; the load moves
 *              from → to as the step scrolls                            default 0 → 0.3
 */
const paramsFor = (s: SceneState): WireParams => ({ material: str(s, "material", "steel") as MaterialId, F: 0, d: 1, L: 2 });

export default function WireConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [w] = useState(fresh);
  const c = useRef({ step: -1 });
  return (
    <Scene
      fill
      p={paramsFor(s)}
      live={w}
      drive={(dt) => {
        const st = scroll.current;
        const sc = steps[st.step]?.scene ?? {};
        const p = paramsFor(sc);
        if (c.current.step !== st.step) {
          c.current.step = st.step;
          restart(w);
        }
        const from = num(sc, "from", 0), to = num(sc, "to", 0.3);
        const k = st.reduced ? 1 : st.stepProgress;
        apply(w, p, limits(p).breaking * (from + (to - from) * k), dt);
      }}
    />
  );
}
