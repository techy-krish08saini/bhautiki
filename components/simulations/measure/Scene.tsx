"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import { SceneHtml as Html } from "@/components/scenes/SceneHtml";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { Label3D } from "@/components/scenes/Label3D";
import { FitView } from "@/components/scenes/FitView";
import { C, R_EARTH, TARGETS, type TargetId } from "./model";

/** World units per Earth radius. Everything is drawn to scale. */
const K = 0.15;
const RM = 0.2727; // Moon radius in Earth radii

/** Pulse state: time since the pulse left (s, simulation time). */
export type Pulse = { t: number };

function LiveText({ get, className = "text-plate-fg" }: { get: () => string; className?: string }) {
  const div = useRef<HTMLDivElement>(null);
  const fn = useRef(get);
  useEffect(() => {
    fn.current = get;
  });
  useFrame(() => {
    if (div.current) div.current.textContent = fn.current();
  });
  return (
    <Html center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
      <div ref={div} className={`num whitespace-nowrap text-[11px] ${className}`} />
    </Html>
  );
}

export function MeasureWorld({ target, pulse, decimals, drive }: { target: TargetId; pulse: Pulse; decimals: number; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const dist = TARGETS[target].d / R_EARTH; // in Earth radii
  const x1 = dist * K;
  const dot = useRef<THREE.Mesh>(null);
  const trail = useRef<THREE.Mesh>(null);
  const oneWay = TARGETS[target].d / C;

  useFrame(() => {
    // Light travels at c: position along the beam from the time since launch.
    const s = pulse.t;
    const out = s <= oneWay ? s / oneWay : Math.max(0, 2 - s / oneWay);
    const x = K + (x1 - K) * out;
    dot.current?.position.set(x, 0, 0);
    if (dot.current) dot.current.visible = s < 2 * oneWay;
    if (trail.current) {
      const back = s > oneWay;
      const len = Math.min(0.6, (x1 - K) * 0.08);
      trail.current.scale.set(len, 1, 1);
      trail.current.position.set(x + (back ? len / 2 : -len / 2), 0, 0);
      trail.current.visible = s < 2 * oneWay;
    }
  });

  return (
    <>
      <FitView box={{ min: [-0.4, -0.6, 0], max: [x1 + 0.4, 0.6, 0] }} margin={1.1} />
      <mesh>
        <sphereGeometry args={[K * 0.995, 32, 16]} />
        <meshBasicMaterial color={plate.faint} toneMapped={false} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <sphereGeometry args={[K, 18, 10]} />
        <meshBasicMaterial color={palette.cobalt} wireframe transparent opacity={0.6} toneMapped={false} />
      </mesh>
      <Label3D position={[0, -K - 0.18, 0]} tone="muted">
        Earth
      </Label3D>
      {target === "moon" ? (
        <mesh position={[x1, 0, 0]}>
          <sphereGeometry args={[RM * K, 24, 12]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
      ) : (
        <mesh position={[x1, 0, 0]}>
          <boxGeometry args={[0.05, 0.03, 0.03]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
      )}
      <Label3D position={[x1, -0.2, 0]} tone="fg">
        {target === "moon" ? "Moon" : "satellite"}
      </Label3D>
      <Line points={[[K, 0, 0], [x1, 0, 0]]} color={plate.rule} lineWidth={1} dashed dashSize={0.05} gapSize={0.05} />
      <Line points={[[0, 0.42, 0], [x1, 0.42, 0]]} color={plate.muted} lineWidth={1} />
      <Line points={[[0, 0.37, 0], [0, 0.47, 0]]} color={plate.muted} lineWidth={1} />
      <Line points={[[x1, 0.37, 0], [x1, 0.47, 0]]} color={plate.muted} lineWidth={1} />
      <Label3D position={[x1 / 2, 0.55, 0]} tone="muted">
        {dist.toFixed(1)} Earth radii, drawn to scale
      </Label3D>
      <mesh ref={dot}>
        <sphereGeometry args={[0.03, 12, 8]} />
        <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
      </mesh>
      <mesh ref={trail}>
        <boxGeometry args={[1, 0.012, 0.012]} />
        <meshBasicMaterial color={palette.vermilion} transparent opacity={0.45} toneMapped={false} />
      </mesh>
      <group position={[0, -0.5, 0]}>
        <LiveText className="text-vermilion" get={() => `clock: ${Math.min(pulse.t, 2 * oneWay).toFixed(decimals)} s`} />
      </group>
    </>
  );
}

export default function MeasureScene(props: Parameters<typeof MeasureWorld>[0] & { fill?: boolean; className?: string }) {
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      label="A laser pulse travels from the Earth to the Moon and back at the speed of light, drawn to scale. A clock times the echo."
      camera={{ position: [4.5, 0.6, 9], fov: 34 }}
      target={[4.5, 0, 0]}
    >
      <MeasureWorld {...props} />
    </SceneCanvas>
  );
}
