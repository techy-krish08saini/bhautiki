"use client";

import { useMemo, useRef } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { useSceneCursor } from "./Cursor";

type Controls = { enabled: boolean } | null;

/**
 * Drag an object across a plane in the scene.
 *
 *   const bind = useDragOnPlane({ normal: [0, 0, 1], onDrag: (p) => setPos(p) });
 *   <mesh {...bind} />
 *
 * The plane passes through the point where the drag started. Orbit controls
 * are paused while dragging, and the crosshair shows grab / grabbing.
 * Every draggable thing must also have a slider, for keyboard users.
 */
export function useDragOnPlane({
  normal = [0, 1, 0],
  onDrag,
  onStart,
  onEnd,
}: {
  normal?: [number, number, number];
  onDrag: (point: THREE.Vector3) => void;
  onStart?: () => void;
  onEnd?: () => void;
}) {
  const get = useThree((s) => s.get);
  const controls = () => get().controls as unknown as Controls;
  const cursor = useSceneCursor();
  const plane = useMemo(() => new THREE.Plane(), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const offset = useRef(new THREE.Vector3());
  const dragging = useRef(false);
  const n = useMemo(() => new THREE.Vector3(...normal).normalize(), [normal]);

  return {
    onPointerOver: () => cursor.setMode("grab"),
    onPointerOut: () => {
      if (!dragging.current) cursor.setMode("default");
    },
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      (e.target as Element).setPointerCapture?.(e.pointerId);
      dragging.current = true;
      plane.setFromNormalAndCoplanarPoint(n, e.point);
      offset.current.copy(e.eventObject.getWorldPosition(new THREE.Vector3())).sub(e.point);
      const c = controls();
      if (c) c.enabled = false;
      cursor.setMode("grabbing");
      onStart?.();
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (!dragging.current) return;
      e.stopPropagation();
      if (e.ray.intersectPlane(plane, hit)) onDrag(hit.clone().add(offset.current));
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      if (!dragging.current) return;
      (e.target as Element).releasePointerCapture?.(e.pointerId);
      dragging.current = false;
      const c = controls();
      if (c) c.enabled = true;
      cursor.setMode("grab");
      onEnd?.();
    },
  };
}
