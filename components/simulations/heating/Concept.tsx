"use client";

import { useRef, useState } from "react";
import Scene, { type HeatLive, type HeatMode } from "./Scene";
import { C_WATER, cooling, stages, stateAfter } from "./model";
import { num, str, type ConceptProps, type SceneState } from "../types";

function set(live: HeatLive, patch: Partial<HeatLive>) {
  Object.assign(live, patch);
}

/**
 * Concept scene for heat, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode    "heat" | "rail" | "cool"                       default "heat"
 *   heat:   start "ice" | "water" (water starts at 20 °C)   default "ice"
 *   rail:   dT, the warming in °C; scroll moves it 0 → dT  default 60
 *   cool:   T0 (°C, 90), k (per s, 0.25), surroundings 25 °C
 */
const P = { m: 0.5, P: 1000, T0: -20 };

export default function HeatingConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState<HeatLive>(() => ({ ...stateAfter(P, 0), power: 1000, m: 0.5, dT: 0, t: 0 }));
  const c = useRef({ step: -1, t: 0 });
  return (
    <Scene
      fill
      mode={str(s, "mode", "heat") as HeatMode}
      live={live}
      drive={(dt) => {
        const st = scroll.current;
        const sc: SceneState = steps[st.step]?.scene ?? {};
        if (c.current.step !== st.step) {
          c.current.step = st.step;
          c.current.t = 0;
        }
        if (!st.reduced) c.current.t += dt;
        const mode = str(sc, "mode", "heat");
        if (mode === "rail") {
          set(live, { dT: num(sc, "dT", 60) * (st.reduced ? 1 : st.stepProgress) });
          return;
        }
        if (mode === "cool") {
          const T = cooling(25, num(sc, "T0", 90), num(sc, "k", 0.25), c.current.t);
          set(live, { T, ice: 0, water: P.m, steam: 0, phase: "water", t: c.current.t });
          if (c.current.t > 20) c.current.t = 0;
          return;
        }
        // Heating plays the whole run in 24 s; "water" starts with water at 20 °C.
        const total = stages(P).boiled;
        const start = str(sc, "start", "ice") === "water" ? stages(P).melted + P.m * C_WATER * 20 : 0;
        const Q = start + ((total * 1.02 - start) * ((st.reduced ? 12 : c.current.t) % 24)) / 24;
        set(live, { ...stateAfter(P, Q), t: c.current.t, power: P.P, m: P.m });
      }}
    />
  );
}
