"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { Label3D } from "@/components/scenes/Label3D";
import { displacement, nearest, type StringParams } from "./model";

/** The string always spans WIDTH world units; displacements are drawn to the same scale. */
const WIDTH = 4;
const N = 240;
const DOTS = 36;

export type WaveMode = "driven" | "travel" | "longitudinal" | "superpose" | "standing" | "beats";
export type Clock = { theta: number };

const X = (u: number) => (u - 0.5) * WIDTH; // u ∈ [0, 1] along the string

/** Write y(u) into a line's points, or hide it when fn is null. */
function writeLine(l: THREE.Line | null, fn: ((u: number) => number) | null) {
  if (!l) return;
  l.visible = !!fn;
  if (!fn) return;
  const pos = l.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    pos.setXYZ(i, X(u), fn(u), 0);
  }
  pos.needsUpdate = true;
}

function makeLine(color: string, opacity = 1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((N + 1) * 3), 3));
  // Points are rewritten every frame, so the bounding sphere three.js computed once is stale: never cull.
  return Object.assign(new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false })), { frustumCulled: false });
}

export function StringWorld({
  p,
  mode,
  harmonicN = 3,
  clock,
  showParts = true,
  drive,
}: {
  p: StringParams;
  mode: WaveMode;
  harmonicN?: number;
  clock: Clock;
  showParts?: boolean;
  drive?: (dt: number) => void;
}) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const lines = useMemo(() => ({ main: makeLine(palette.paper), a: makeLine(palette.cobalt, 0.7), b: makeLine(palette.vermilion, 0.6), env: makeLine(plate.muted, 0.8) }), []);
  const dots = useRef<THREE.InstancedMesh>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const mainRef = useRef<THREE.Line>(null);
  const aRef = useRef<THREE.Line>(null);
  const bRef = useRef<THREE.Line>(null);
  const envRef = useRef<THREE.Line>(null);

  const fixedEnds = mode === "driven" || mode === "standing";
  const near = nearest(p);
  const nodeCount = mode === "standing" ? harmonicN : mode === "driven" && near.off < 0.03 ? near.n : 0;

  useFrame(() => {
    const th = clock.theta;
    const set = (key: "main" | "a" | "b" | "env", fn: ((u: number) => number) | null) =>
      writeLine({ main: mainRef, a: aRef, b: bRef, env: envRef }[key].current, fn);
    const k = 2 * Math.PI * 2; // two wavelengths across
    switch (mode) {
      case "driven":
        set("main", (u) => displacement(p, u * p.L, th) * WIDTH);
        set("a", null);
        set("b", null);
        set("env", null);
        break;
      case "travel":
        set("main", (u) => 0.3 * Math.sin(k * u - th));
        set("a", null);
        set("b", null);
        set("env", null);
        break;
      case "superpose":
        set("main", (u) => 0.22 * (Math.sin(k * u - th) + Math.sin(k * u + th)));
        set("a", showParts ? (u) => 0.22 * Math.sin(k * u - th) : null);
        set("b", showParts ? (u) => 0.22 * Math.sin(k * u + th) : null);
        set("env", null);
        break;
      case "standing":
        set("main", (u) => 0.35 * Math.sin(harmonicN * Math.PI * u) * Math.cos(th));
        set("env", (u) => 0.35 * Math.abs(Math.sin(harmonicN * Math.PI * u)));
        set("a", (u) => -0.35 * Math.abs(Math.sin(harmonicN * Math.PI * u)));
        set("b", null);
        break;
      case "beats": {
        // x is time here: two notes 6.0 and 6.6 cycles across the window, scrolling left.
        const s = th / (2 * Math.PI);
        set("main", (u) => 0.16 * (Math.sin(2 * Math.PI * 6 * (u + s)) + Math.sin(2 * Math.PI * 6.6 * (u + s))));
        set("env", (u) => 0.32 * Math.abs(Math.cos(Math.PI * 0.6 * (u + s))));
        set("a", (u) => -0.32 * Math.abs(Math.cos(Math.PI * 0.6 * (u + s))));
        set("b", null);
        break;
      }
      case "longitudinal":
        set("main", null);
        set("a", null);
        set("b", null);
        set("env", null);
        break;
    }
    const d = dots.current;
    if (d) {
      d.visible = mode === "longitudinal";
      if (d.visible) {
        for (let i = 0; i < DOTS; i++) {
          const u0 = i / (DOTS - 1);
          // Each particle moves along the direction of travel about its own rest position.
          const u = u0 + 0.018 * Math.sin(k * u0 - th);
          for (let row = 0; row < 3; row++) {
            obj.position.set(X(u), (row - 1) * 0.22, 0);
            obj.updateMatrix();
            d.setMatrixAt(i * 3 + row, obj.matrix);
          }
        }
        d.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <>
      <Line points={[[X(0) - 0.2, 0, 0], [X(1) + 0.2, 0, 0]]} color={plate.rule} lineWidth={1} dashed dashSize={0.06} gapSize={0.06} />
      <primitive ref={envRef} object={lines.env} />
      <primitive ref={aRef} object={lines.a} />
      <primitive ref={bRef} object={lines.b} />
      <primitive ref={mainRef} object={lines.main} />
      <instancedMesh ref={dots} args={[undefined, undefined, DOTS * 3]} visible={false} frustumCulled={false}>
        <sphereGeometry args={[0.035, 8, 6]} />
        <meshBasicMaterial color={palette.paper} toneMapped={false} />
      </instancedMesh>
      {fixedEnds &&
        [0, 1].map((u) => (
          <mesh key={u} position={[X(u) + (u ? 0.06 : -0.06), 0, 0]}>
            <boxGeometry args={[0.1, 0.9, 0.3]} />
            <meshBasicMaterial color={plate.rule} toneMapped={false} />
          </mesh>
        ))}
      {nodeCount > 0 &&
        Array.from({ length: nodeCount + 1 }, (_, j) => (
          <group key={j} position={[X(j / nodeCount), 0, 0]}>
            <mesh rotation={[0, 0, 0]}>
              <torusGeometry args={[0.05, 0.008, 8, 24]} />
              <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
            </mesh>
            {j === 1 && (
              <Label3D position={[0, -0.55, 0]} tone="accent">
                node
              </Label3D>
            )}
          </group>
        ))}
      {nodeCount > 0 && (
        <>
          <Label3D position={[X(0.5 / nodeCount), 0.62, 0]} tone="muted">
            antinode
          </Label3D>
          <Line points={[[X(1 / nodeCount), -0.75, 0], [X(2 / nodeCount), -0.75, 0]]} color={plate.muted} lineWidth={1} />
          <Label3D position={[X(1.5 / nodeCount), -0.9, 0]} tone="muted">
            {nodeCount > 1 ? "λ/2" : "λ/2 = L"}
          </Label3D>
        </>
      )}
      {mode === "travel" && (
        <Label3D position={[X(1) + 0.1, 0.5, 0]} tone="muted">
          v →
        </Label3D>
      )}
      {mode === "beats" && (
        <Label3D position={[X(1), -0.6, 0]} tone="muted">
          time →
        </Label3D>
      )}
      {mode === "longitudinal" && (
        <Label3D position={[X(1) + 0.1, 0.5, 0]} tone="muted">
          v →
        </Label3D>
      )}
    </>
  );
}

export default function StringScene(props: Parameters<typeof StringWorld>[0] & { fill?: boolean }) {
  return (
    <SceneCanvas
      fill={props.fill}
      label="A stretched string. When driven at one of its natural frequencies, it forms a standing wave with fixed nodes."
      camera={{ position: [0.4, 0.9, 5.6], fov: 38 }}
      target={[0, 0, 0]}
    >
      <StringWorld {...props} />
    </SceneCanvas>
  );
}
