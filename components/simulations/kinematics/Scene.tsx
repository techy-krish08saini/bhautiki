"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { VectorArrow } from "@/components/scenes/VectorArrow";
import { Label3D } from "@/components/scenes/Label3D";
import { FitView } from "@/components/scenes/FitView";
import { G, brakingDistance, reactionDistance, stoppingDistance, type CarParams, type CarState } from "./model";

/** World units per metre. */
const W = 0.06;
const CAR = 1.6; // drawn a little larger than life so it reads at road scale
export const FALL_H = 45; // m, height of the drop tower

export type KinLayers = { velocity: boolean; acceleration: boolean; distances: boolean };
export type FallState = { y: number; v: number };
export type KinMode = "car" | "fall";

function Car({ live }: { live: CarState }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => g.current?.position.set(live.x * W, 0, 0));
  const s = W * CAR;
  return (
    <group ref={g}>
      <group position={[-2.1 * s, 0, 0]}>
        <mesh position={[2.1 * s, 0.75 * s, 0]}>
          <boxGeometry args={[4.2 * s, 0.9 * s, 1.8 * s]} />
          <meshBasicMaterial color={plate.faint} toneMapped={false} />
        </mesh>
        <lineSegments position={[2.1 * s, 0.75 * s, 0]}>
          <edgesGeometry args={[new THREE.BoxGeometry(4.2 * s, 0.9 * s, 1.8 * s)]} />
          <lineBasicMaterial color={palette.paper} toneMapped={false} />
        </lineSegments>
        <lineSegments position={[1.8 * s, 1.5 * s, 0]}>
          <edgesGeometry args={[new THREE.BoxGeometry(2.2 * s, 0.7 * s, 1.6 * s)]} />
          <lineBasicMaterial color={palette.paper} toneMapped={false} />
        </lineSegments>
      </group>
    </group>
  );
}

function Road({ length }: { length: number }) {
  const ticks = useMemo(() => {
    const t: { x: number; label: boolean }[] = [];
    for (let x = 0; x <= length; x += 10) t.push({ x, label: x % (length > 120 ? 40 : 20) === 0 });
    return t;
  }, [length]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(length / 2 - 5) * W, -0.001, 0]}>
        <planeGeometry args={[(length + 10) * W, 8 * W]} />
        <meshBasicMaterial color={plate.faint} transparent opacity={0.8} toneMapped={false} />
      </mesh>
      <Line points={[[-5 * W, 0, 4 * W], [(length + 5) * W, 0, 4 * W]]} color={plate.muted} lineWidth={1} />
      <Line points={[[-5 * W, 0, -4 * W], [(length + 5) * W, 0, -4 * W]]} color={plate.muted} lineWidth={1} />
      <Line points={[[-5 * W, 0, 0], [(length + 5) * W, 0, 0]]} color={plate.rule} lineWidth={1} dashed dashSize={3 * W} gapSize={3 * W} />
      {ticks.map((t) => (
        <group key={t.x}>
          <Line points={[[t.x * W, 0, 4 * W], [t.x * W, 0, 5 * W]]} color={plate.muted} lineWidth={1} />
          {t.label && (
            <Label3D position={[t.x * W, 0, 6.5 * W]} tone="muted">
              {t.x} m
            </Label3D>
          )}
        </group>
      ))}
    </group>
  );
}

/** Brackets showing the reaction distance and the braking distance. */
function Distances({ p }: { p: CarParams }) {
  const dr = reactionDistance(p), db = brakingDistance(p);
  const z = -6 * W;
  const bracket = (x0: number, x1: number, color: string, label: string, tone: "second" | "accent") => (
    <group>
      <Line points={[[x0 * W, 0, z], [x1 * W, 0, z]]} color={color} lineWidth={2} />
      <Line points={[[x0 * W, 0, z - W], [x0 * W, 0, z + W]]} color={color} lineWidth={1.5} />
      <Line points={[[x1 * W, 0, z - W], [x1 * W, 0, z + W]]} color={color} lineWidth={1.5} />
      <Label3D position={[((x0 + x1) / 2) * W, 0, z - 2.5 * W]} tone={tone}>
        {label}
      </Label3D>
    </group>
  );
  return (
    <>
      {bracket(0, dr, palette.cobalt, `reacting: u·t_r = ${dr.toFixed(1)} m`, "second")}
      {bracket(dr, dr + db, palette.vermilion, `braking: u²/2b = ${db.toFixed(1)} m`, "accent")}
      <Label3D position={[0, 0, 9 * W]} tone="muted">
        sees danger
      </Label3D>
      <Label3D position={[(dr + db) * W, 0, 9 * W]} tone="fg">
        stops
      </Label3D>
    </>
  );
}

function Tower({ fall }: { fall: FallState }) {
  const ball = useRef<THREE.Mesh>(null);
  useFrame(() => ball.current?.position.set(0, fall.y * W + 0.08, 0));
  return (
    <group>
      <mesh position={[-0.25, (FALL_H * W) / 2, 0]}>
        <boxGeometry args={[0.18, FALL_H * W, 0.3]} />
        <meshBasicMaterial color={plate.rule} toneMapped={false} />
      </mesh>
      <Line points={[[0.35, 0, 0], [0.35, FALL_H * W, 0]]} color={plate.muted} lineWidth={1} />
      {[0, 15, 30, 45].map((h) => (
        <group key={h}>
          <Line points={[[0.35, h * W, 0], [0.45, h * W, 0]]} color={plate.muted} lineWidth={1} />
          <Label3D position={[0.75, h * W, 0]} tone="muted">
            {h} m
          </Label3D>
        </group>
      ))}
      <mesh ref={ball}>
        <sphereGeometry args={[0.08, 20, 10]} />
        <meshBasicMaterial color={palette.paper} toneMapped={false} />
      </mesh>
      <VectorArrow quantity="velocity" scale={0.025} label="v" get={() => (fall.v < -0.3 ? { from: [0.15, fall.y * W + 0.08, 0], vec: [0, fall.v, 0] } : null)} />
      <VectorArrow quantity="acceleration" scale={0.05} label="g" get={() => ({ from: [-0.15, fall.y * W + 0.08, 0], vec: [0, -G, 0] })} />
    </group>
  );
}

export function KinematicsWorld({
  p,
  live,
  fall,
  mode,
  layers,
  drive,
}: {
  p: CarParams;
  live: CarState;
  fall: FallState;
  mode: KinMode;
  layers: KinLayers;
  drive?: (dt: number) => void;
}) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const d = stoppingDistance(p);
  const length = Math.max(60, Math.ceil((d + 15) / 10) * 10);
  const box =
    mode === "fall"
      ? { min: [-1, -0.2, 0] as [number, number, number], max: [1.4, FALL_H * W + 0.3, 0] as [number, number, number] }
      : { min: [-8 * W, -0.2, -9 * W] as [number, number, number], max: [(d + 10) * W, 0.6, 8 * W] as [number, number, number] };
  const top = () => 1.4 * W * CAR + 0.1;
  return (
    <>
      <FitView box={box} />
      {mode === "fall" ? (
        <Tower fall={fall} />
      ) : (
        <>
          <Road length={length} />
          <Car live={live} />
          {layers.distances && <Distances p={p} />}
          <VectorArrow quantity="velocity" visible={layers.velocity} scale={0.03} label="v" get={() => (live.v > 0.2 ? { from: [live.x * W, top(), 0], vec: [live.v, 0, 0] } : null)} />
          <VectorArrow quantity="acceleration" visible={layers.acceleration} scale={0.06} label="a" get={() => (live.a !== 0 ? { from: [live.x * W, top() + 0.18, 0], vec: [live.a, 0, 0] } : null)} />
        </>
      )}
    </>
  );
}

export default function KinematicsScene(props: Parameters<typeof KinematicsWorld>[0] & { fill?: boolean; className?: string }) {
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      label={props.mode === "fall" ? "A ball dropped from a 45 metre tower, speeding up as it falls." : "A car on a straight road: it keeps its speed while the driver reacts, then brakes to a stop."}
      camera={{ position: [2, 6, 5], fov: 34 }}
      target={[2, 0, 0]}
    >
      <KinematicsWorld {...props} />
    </SceneCanvas>
  );
}
