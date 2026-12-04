"use client";

import { useRef, useState } from "react";
import Scene, { FALL_H } from "./Scene";
import { carAt, createCarState, fallAt, stopTime } from "./model";
import { bool, num, str, type ConceptProps } from "../types";

/** The falling ball's state is plain mutable data read by the scene each frame. */
function setFall(f: { y: number; v: number }, y: number, v: number) {
  f.y = y;
  f.v = v;
}

/**
 * Concept scene for straight-line motion, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode       "cruise" | "brake" | "fall"     default "brake"
 *              cruise: constant velocity; brake: react then brake; fall: ball dropped from a 45 m tower
 *   speed      number, m/s                     default 20
 *   reaction   number, s                       default 1
 *   decel      number, m/s²                    default 5
 *   velocity, acceleration, distances         booleans
 */
export default function KinematicsConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const mode = str(s, "mode", "brake");
  const cruise = mode === "cruise";
  const p = { u: num(s, "speed", 20), tr: cruise ? 1e6 : num(s, "reaction", 1), b: num(s, "decel", 5) };
  const [live] = useState(createCarState);
  const [fall] = useState(() => ({ y: FALL_H, v: 0 }));
  const clock = useRef({ t: 0, step: -1 });

  return (
    <Scene
      fill
      p={cruise ? { ...p, tr: 3, b: 1e6 } : p}
      live={live}
      fall={fall}
      mode={mode === "fall" ? "fall" : "car"}
      layers={{ velocity: bool(s, "velocity", true), acceleration: bool(s, "acceleration", !cruise), distances: bool(s, "distances", !cruise) }}
      drive={(dt) => {
        const st = scroll.current;
        const c = clock.current;
        if (c.step !== st.step) {
          c.step = st.step;
          c.t = 0;
        }
        const sc = steps[st.step]?.scene ?? {};
        const m = str(sc, "mode", "brake");
        if (!st.reduced) c.t += dt;
        if (m === "fall") {
          const f = fallAt(FALL_H, st.reduced ? 1.8 : c.t);
          setFall(fall, f.y, f.v);
          if (c.t > f.tLand + 1) c.t = 0;
          return;
        }
        const pp = { u: num(sc, "speed", 20), tr: num(sc, "reaction", 1), b: num(sc, "decel", 5) };
        if (m === "cruise") {
          // Constant velocity across the first 60 m, then repeat.
          const period = 60 / pp.u;
          carAt({ ...pp, tr: 1e6 }, st.reduced ? period / 2 : c.t % period, live);
          return;
        }
        carAt(pp, st.reduced ? pp.tr + pp.u / pp.b / 2 : c.t, live);
        if (c.t > stopTime(pp) + 1.2) c.t = 0;
      }}
    />
  );
}
