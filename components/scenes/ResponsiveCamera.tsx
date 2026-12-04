"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";

/** Zoom that keeps a scene composed for `composedAspect` fully visible at `aspect`. */
export const responsiveZoom = (aspect: number, composedAspect = 4 / 3) => Math.min(1, aspect / composedAspect);

/**
 * Keeps the horizontal field of view constant when a plate is narrower than
 * the aspect ratio the scene was composed for (pinned scenes, phones).
 * Wider plates keep the vertical framing.
 */
export function ResponsiveCamera({ composedAspect = 4 / 3 }: { composedAspect?: number }) {
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  useEffect(() => {
    const camera = get().camera;
    if (!("isPerspectiveCamera" in camera)) return;
    const aspect = size.width / Math.max(size.height, 1);
    // FitView reads this, so both always agree on the framing.
    camera.userData.composedAspect = composedAspect;
    camera.zoom = responsiveZoom(aspect, composedAspect);
    camera.updateProjectionMatrix();
  }, [get, size, composedAspect]);
  return null;
}
