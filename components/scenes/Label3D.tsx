"use client";

import type { ReactNode } from "react";
import { SceneHtml } from "./SceneHtml";

type Vec3 = [number, number, number];

/**
 * A DOM label pinned to a point in the scene. Crisp text, our fonts.
 * Hides with its parent group (see SceneHtml).
 */
export function Label3D({
  position = [0, 0, 0],
  children,
  tone = "fg",
  align = "center",
}: {
  position?: Vec3;
  children: ReactNode;
  tone?: "fg" | "muted" | "accent" | "second";
  align?: "center" | "left" | "right";
}) {
  const color = {
    fg: "text-plate-fg",
    muted: "text-plate-muted",
    accent: "text-vermilion",
    second: "text-[color-mix(in_oklab,var(--cobalt)_70%,var(--paper))]",
  }[tone];
  const shift = align === "left" ? "translate-x-2" : align === "right" ? "-translate-x-full -ml-2" : "-translate-x-1/2";
  return (
    <SceneHtml position={position}>
      <div className={`num -translate-y-1/2 whitespace-nowrap text-[11px] select-none ${shift} ${color}`}>{children}</div>
    </SceneHtml>
  );
}
