"use client";

import { useRef, useState } from "react";
import Scene from "./Scene";
import { createTrackState, stepTrack, type TrackParams } from "./model";
import { bool, num, type ConceptProps, type SceneState } from "../types";

function restart(s: ReturnType<typeof createTrackState>) {
  Object.assign(s, createTrackState());
}

/**
 * Concept scene for work and energy: a ball on a track.
 *
 * Scene keys (chapter JSON → concept.steps[].scene):
 *   h0        number, start height (m)    default 20
 *   h1        number, hill height (m)     default 12
 *   mu        number, friction            default 0
 *   velocity  boolean                     default true
 * Each run lasts 14 s, then the ball is released again.
 */
const paramsFor = (s: SceneState): TrackParams => ({ h0: num(s, "h0", 20), h1: num(s, "h1", 12), mu: num(s, "mu", 0), m: 1 });

export default function TrackConcept({ steps, active, scroll }: ConceptProps) {
  const s = steps[active]?.scene ?? {};
  const [live] = useState(createTrackState);
  const c = useRef({ step: -1, timer: 0 });
  return (
    <Scene
      fill
      p={paramsFor(s)}
      live={live}
      showVelocity={bool(s, "velocity", true)}
      drive={(dt) => {
        const st = scroll.current;
        const cc = c.current;
        if (cc.step !== st.step || cc.timer > 14) {
          cc.step = st.step;
          cc.timer = 0;
          restart(live);
        }
        if (st.reduced) return;
        cc.timer += dt;
        stepTrack(paramsFor(steps[st.step]?.scene ?? {}), live, dt);
      }}
    />
  );
}
