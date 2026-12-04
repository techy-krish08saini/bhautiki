"use client";

import { useRef, useState } from "react";
import Scene, { type RotMode } from "./Scene";
import { createStool, stepLever, stepStool } from "./model";
import { bool, num, str, type ConceptProps, type SceneState } from "../types";

function restart(s: ReturnType<typeof createStool>, l: { angle: number; w: number }, omega: number) {
  Object.assign(s, createStool(), { omega });
  Object.assign(l, { angle: 0, w: 0 });
}

/**
 * Concept scene for rotation, driven by scroll.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   mode     "stool" | "lever"                                     default "stool"
 *   stool:   m (kg, 2), r (m, 0.8), omega (start rad/s, 1.5), torque (N m, 0),
 *            pullIn (boolean: scroll moves the masses from 0.9 m to 0.15 m)
 *   lever:   m1, d1, m2, d2 (kg, m), com (boolean: show the centre of mass)
 */
const stoolFor = (s: SceneState, progress: number) => {
  const pull = bool(s, "pullIn", false);
  const r = pull ? 0.9 - 0.75 * progress : num(s, "r", 0.8);
  return { m: num(s, "m", 2), r, torque: num(s, "torque", 0), pushing: num(s, "torque", 0) > 0 };
};
const leverFor = (s: SceneState) => ({ m1: num(s, "m1", 2), d1: num(s, "d1", 0.6), m2: num(s, "m2", 3), d2: num(s, "d2", 0.4) });

export default function RotationConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [stool] = useState(createStool);
  const [lever] = useState(() => ({ angle: 0, w: 0 }));
  const c = useRef({ step: -1 });
  return (
    <Scene
      fill
      mode={str(s, "mode", "stool") as RotMode}
      stool={stoolFor(s, 0)}
      stoolState={stool}
      lever={leverFor(s)}
      leverState={lever}
      showCom={bool(s, "com", false)}
      drive={(dt) => {
        const st = scroll.current;
        const sc = steps[st.step]?.scene ?? {};
        if (c.current.step !== st.step) {
          c.current.step = st.step;
          restart(stool, lever, num(sc, "omega", 1.5));
          if (bool(sc, "pullIn", false)) Object.assign(stool, { r: 0.9 });
        }
        const step = st.reduced ? 0 : dt;
        if (str(sc, "mode", "stool") === "lever") stepLever(leverFor(sc), lever, step || 0.5);
        else {
          stepStool(stoolFor(sc, st.stepProgress), stool, step);
          // With a steady push the spin keeps growing; start over after a while.
          if (stool.omega > 12) restart(stool, lever, num(sc, "omega", 1.5));
        }
      }}
    />
  );
}
