"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { responsiveZoom } from "./ResponsiveCamera";

type Box = { min: [number, number, number]; max: [number, number, number] };

/**
 * Glides the camera so a box of the scene fills the plate, keeping the
 * student's current viewing direction. Re-runs whenever `box` changes
 * (e.g. a new range after moving a slider). Works with or without orbit controls.
 */
export function FitView({ box, margin = 1.25, speed = 4 }: { box: Box; margin?: number; speed?: number }) {
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const key = [...box.min, ...box.max].map((v) => v.toFixed(2)).join(",");

  useEffect(() => {
    const { camera, controls } = get() as unknown as {
      camera: THREE.PerspectiveCamera;
      controls: { target: THREE.Vector3 } | null;
    };
    const min = new THREE.Vector3(...box.min);
    const max = new THREE.Vector3(...box.max);
    const center = min.clone().add(max).multiplyScalar(0.5);
    const half = max.clone().sub(min).multiplyScalar(0.5 * margin);
    const aspect = size.width / Math.max(1, size.height);
    // Account for ResponsiveCamera's zoom, which narrows the view on tall plates.
    const tanV = Math.tan((camera.fov * Math.PI) / 360) / responsiveZoom(aspect, camera.userData.composedAspect ?? 4 / 3);
    const tanH = tanV * aspect;
    // Seen from above, depth (z) fills the screen vertically too, so frame the larger of y and z.
    const dist = Math.max(Math.max(half.y, half.z) / tanV, half.x / tanH, 2);
    const from = controls?.target ?? center;
    const dir = camera.position.clone().sub(from).normalize();
    goal.current = { pos: center.clone().add(dir.multiplyScalar(dist)), target: center };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, size.width, size.height, margin, get]);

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
