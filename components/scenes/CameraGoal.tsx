"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

type Vec3 = [number, number, number];

/**
 * Glides the camera (and orbit target) to a viewpoint whenever it changes.
 * Use this when one scene has several set-ups with their own views, instead
 * of remounting the Canvas: a remount throws away the WebGL context and the
 * plate flashes blank.
 */
export function CameraGoal({ position, target, speed = 5 }: { position: Vec3; target: Vec3; speed?: number }) {
  const get = useThree((s) => s.get);
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const first = useRef(true);
  const key = [...position, ...target].join(",");

  useEffect(() => {
    // The Canvas already starts at the first viewpoint.
    if (first.current) {
      first.current = false;
      return;
    }
    goal.current = { pos: new THREE.Vector3(...position), target: new THREE.Vector3(...target) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useFrame(({ camera }, dt) => {
    const g = goal.current;
    if (!g) return;
    const controls = get().controls as unknown as { target: THREE.Vector3; update: () => void } | null;
    const k = 1 - Math.exp(-Math.min(dt, 1 / 30) * speed);
    camera.position.lerp(g.pos, k);
    if (controls) {
      controls.target.lerp(g.target, k);
      controls.update();
    } else camera.lookAt(g.target);
    if (camera.position.distanceToSquared(g.pos) < 1e-5) goal.current = null;
  });
  return null;
}
