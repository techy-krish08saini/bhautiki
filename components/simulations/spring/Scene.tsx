"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { VectorArrow } from "@/components/scenes/VectorArrow";
import { Axes, FloorGrid } from "@/components/scenes/Axes";
import { Label3D } from "@/components/scenes/Label3D";
import type { SpringState } from "./model";
import { SpringFallback } from "./Fallback2D";

/** World units per metre. */
const S = 4;
const WALL_X = -0.9 * S;
const BLOCK = 0.5;
const COILS = 11;
const SEG = 260;

export type SpringLayers = { velocity: boolean; force: boolean };

function Spring({ live }: { live: SpringState }) {
  const line = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEG + 1) * 3), 3));
    // Points are rewritten every frame, so the bounding sphere three.js computed once is stale: never cull.
    return Object.assign(new THREE.Line(g, new THREE.LineBasicMaterial({ color: palette.paper, toneMapped: false })), { frustumCulled: false });
  }, []);

  const ref = useRef<THREE.Line>(null);
  useFrame(() => {
    if (!ref.current) return;
    // Helix from the wall to the block's left face; length changes with x.
    const end = live.x * S - BLOCK / 2;
    const pos = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    const lead = 0.15;
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG;
      const xs = WALL_X + u * (end - WALL_X);
      const inCoil = xs > WALL_X + lead && xs < end - lead;
      const th = u * COILS * Math.PI * 2;
      pos.setXYZ(i, xs, BLOCK / 2 + (inCoil ? Math.sin(th) * 0.13 : 0), inCoil ? Math.cos(th) * 0.13 : 0);
    }
    pos.needsUpdate = true;
  });

  return <primitive ref={ref} object={line} />;
}

function Block({ live }: { live: SpringState }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.position.x = live.x * S;
  });
  return (
    <group ref={ref}>
      <mesh position={[0, BLOCK / 2, 0]}>
        <boxGeometry args={[BLOCK, BLOCK, BLOCK]} />
        <meshBasicMaterial color={plate.faint} toneMapped={false} />
      </mesh>
      <lineSegments position={[0, BLOCK / 2, 0]}>
        <edgesGeometry args={[new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK)]} />
        <lineBasicMaterial color={palette.paper} toneMapped={false} />
      </lineSegments>
      <Label3D position={[0, BLOCK + 0.12, -BLOCK / 2]} tone="muted">
        m
      </Label3D>
    </group>
  );
}

function Wall() {
  return (
    <group position={[WALL_X, 0, 0]}>
      <mesh position={[-0.04, 0.6, 0]}>
        <boxGeometry args={[0.08, 1.2, 1.2]} />
        <meshBasicMaterial color={plate.rule} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Equilibrium() {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.8, 0, 0, 0.8, 0, 0, 0, 0, 1.4, 0], 3));
    return g;
  }, []);
  return (
    <group>
      <lineSegments geometry={geo}>
        <lineBasicMaterial color={plate.muted} transparent opacity={0.5} toneMapped={false} />
      </lineSegments>
      <Label3D position={[0, 1.55, 0]} tone="muted">
        x = 0
      </Label3D>
    </group>
  );
}

/** Pure view of the spring state. `drive` lets a scroll sequence move it. */
export function SpringWorld({
  live,
  layers,
  drive,
}: {
  live: SpringState;
  layers: SpringLayers;
  drive?: (dt: number) => void;
}) {
  useFrame((_, dt) => drive?.(dt));
  return (
    <>
      <FloorGrid size={3} step={0.25} scale={S} y={-0.001} />
      <Wall />
      <Equilibrium />
      <Spring live={live} />
      <Block live={live} />
      <Axes x={{ name: "x", unit: "m", range: [-0.6, 0.6], tick: 0.1, labelEvery: 3 }} scale={S} origin={[0, 0, 0.75]} />
      <VectorArrow
        quantity="velocity"
        visible={layers.velocity}
        scale={1.2}
        label="v"
        get={() => ({ from: [live.x * S, BLOCK + 0.35, 0], vec: [live.v, 0, 0] })}
      />
      <VectorArrow
        quantity="force"
        visible={layers.force}
        scale={0.07}
        label="F = −kx"
        get={() => ({ from: [live.x * S, BLOCK / 2, 0], vec: [live.F, 0, 0] })}
      />
    </>
  );
}

export default function SpringScene(props: {
  live: SpringState;
  layers: SpringLayers;
  drive?: (dt: number) => void;
  className?: string;
  fill?: boolean;
}) {
  return (
    <SceneCanvas
      label="A block attached to a spring slides back and forth on a frictionless floor. Arrows show its velocity and the spring force."
      camera={{ position: [1.5, 2.6, 7], fov: 34 }}
      target={[-0.6, 0.35, 0]}
      className={props.className}
      fill={props.fill}
      fallback={<SpringFallback live={props.live} layers={props.layers} />}
    >
      <SpringWorld {...props} />
    </SceneCanvas>
  );
}
