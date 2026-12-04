"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { plate } from "@/lib/tokens";
import { Label3D } from "./Label3D";

type AxisSpec = {
  /** e.g. "x" */
  name: string;
  /** e.g. "m" */
  unit?: string;
  /** Physical range shown, in the axis unit */
  range: [number, number];
  /** Tick spacing in the axis unit */
  tick: number;
  /** Label every n-th tick */
  labelEvery?: number;
};

/**
 * Thin labelled axes with ticks and units, like a textbook figure.
 * `scale` = world units per physical unit (shared by all axes).
 */
export function Axes({
  x,
  y,
  z,
  scale = 1,
  origin = [0, 0, 0],
}: {
  x?: AxisSpec;
  y?: AxisSpec;
  z?: AxisSpec;
  scale?: number;
  origin?: [number, number, number];
}) {
  const axes = useMemo(
    () =>
      (
        [
          [x, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)],
          [y, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)],
          [z, new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)],
        ] as const
      ).filter(([a]) => a) as [AxisSpec, THREE.Vector3, THREE.Vector3][],
    [x, y, z],
  );

  const { lineGeo, tickGeo, labels } = useMemo(() => {
    const line: number[] = [];
    const ticks: number[] = [];
    const labels: { pos: [number, number, number]; text: string; key: string }[] = [];
    for (const [a, dir, perp] of axes) {
      const [lo, hi] = a.range;
      const p0 = dir.clone().multiplyScalar(lo * scale);
      const p1 = dir.clone().multiplyScalar(hi * scale);
      line.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
      const n0 = Math.ceil(lo / a.tick - 1e-9);
      const n1 = Math.floor(hi / a.tick + 1e-9);
      const every = a.labelEvery ?? 1;
      for (let n = n0; n <= n1; n++) {
        const v = n * a.tick;
        const p = dir.clone().multiplyScalar(v * scale);
        const t = perp.clone().multiplyScalar(0.06);
        ticks.push(p.x, p.y, p.z, p.x + t.x, p.y + t.y, p.z + t.z);
        if (n !== 0 && n % every === 0) {
          const lp = p.clone().add(perp.clone().multiplyScalar(0.22));
          const d = Math.max(0, -Math.floor(Math.log10(a.tick) + 1e-9));
          labels.push({ pos: [lp.x, lp.y, lp.z], text: v.toFixed(d), key: `${a.name}${n}` });
        }
      }
      const end = dir.clone().multiplyScalar(hi * scale + 0.3);
      labels.push({
        pos: [end.x, end.y, end.z],
        text: a.unit ? `${a.name} / ${a.unit}` : a.name,
        key: `${a.name}-name`,
      });
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(line, 3));
    const tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.Float32BufferAttribute(ticks, 3));
    return { lineGeo: lg, tickGeo: tg, labels };
  }, [axes, scale]);

  return (
    <group position={origin}>
      <lineSegments geometry={lineGeo}>
        <lineBasicMaterial color={plate.muted} toneMapped={false} />
      </lineSegments>
      <lineSegments geometry={tickGeo}>
        <lineBasicMaterial color={plate.muted} toneMapped={false} />
      </lineSegments>
      {labels.map((l) => (
        <Label3D key={l.key} position={l.pos} tone={l.key.endsWith("-name") ? "fg" : "muted"}>
          {l.text}
        </Label3D>
      ))}
    </group>
  );
}

/** Faint floor grid, 1 physical unit per cell by default. */
export function FloorGrid({ size = 10, step = 1, scale = 1, y = 0 }: { size?: number; step?: number; scale?: number; y?: number }) {
  const geo = useMemo(() => {
    const pts: number[] = [];
    const h = (size / 2) * scale;
    for (let v = -size / 2; v <= size / 2 + 1e-9; v += step) {
      const s = v * scale;
      pts.push(-h, 0, s, h, 0, s, s, 0, -h, s, 0, h);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [size, step, scale]);
  return (
    <lineSegments geometry={geo} position={[0, y, 0]}>
      <lineBasicMaterial color={plate.faint} toneMapped={false} />
    </lineSegments>
  );
}
