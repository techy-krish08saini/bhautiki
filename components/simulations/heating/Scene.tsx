"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import { SceneHtml as Html } from "@/components/scenes/SceneHtml";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { CameraGoal } from "@/components/scenes/CameraGoal";
import { Label3D } from "@/components/scenes/Label3D";
import { expansion, type HeatState } from "./model";

export type HeatMode = "heat" | "rail" | "cool";
export type HeatLive = HeatState & { power: number; m: number; dT: number; t: number };

const R = 0.6; // beaker radius
const BUBBLES = 40;

/** Thermometer from −40 °C to 140 °C. */
function Thermometer({ live }: { live: HeatLive }) {
  const merc = useRef<THREE.Mesh>(null);
  const txt = useRef<HTMLDivElement>(null);
  const y = (T: number) => -0.7 + ((T + 40) / 180) * 1.9;
  useFrame(() => {
    const top = y(Math.max(-40, Math.min(140, live.T)));
    if (merc.current) {
      merc.current.scale.set(1, Math.max(0.01, top + 0.75), 1);
      merc.current.position.set(0, (top - 0.75) / 2, 0);
    }
    if (txt.current) txt.current.textContent = `${live.T.toFixed(1)} °C`;
  });
  return (
    <group position={[1.25, 0, 0]}>
      <Line points={[[-0.04, -0.75, 0], [-0.04, 1.25, 0]]} color={plate.muted} lineWidth={1} />
      <Line points={[[0.04, -0.75, 0], [0.04, 1.25, 0]]} color={plate.muted} lineWidth={1} />
      <mesh ref={merc}>
        <boxGeometry args={[0.05, 1, 0.05]} />
        <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
      </mesh>
      {[-40, 0, 50, 100, 140].map((T) => (
        <group key={T}>
          <Line points={[[0.06, y(T), 0], [0.14, y(T), 0]]} color={plate.muted} lineWidth={1} />
          <Label3D position={[0.32, y(T), 0]} tone={T === 0 || T === 100 ? "fg" : "muted"}>
            {T}
          </Label3D>
        </group>
      ))}
      <group position={[0, 1.45, 0]}>
        <Html center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-vermilion" />
        </Html>
      </group>
    </group>
  );
}

function Beaker({ live, mode }: { live: HeatLive; mode: HeatMode }) {
  const ice = useRef<THREE.Mesh>(null);
  const water = useRef<THREE.Mesh>(null);
  const heater = useRef<THREE.MeshBasicMaterial>(null);
  const bub = useRef<THREE.InstancedMesh>(null);
  const label = useRef<HTMLDivElement>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => Array.from({ length: BUBBLES }, (_, i) => ({ x: Math.cos(i * 2.4) * 0.4 * Math.sqrt((i % 7) / 7), z: Math.sin(i * 2.4) * 0.4 * Math.sqrt((i % 7) / 7), o: (i * 0.618) % 1 })), []);
  const ring = (y: number) => Array.from({ length: 49 }, (_, i) => [R * Math.cos((i / 48) * Math.PI * 2), y, R * Math.sin((i / 48) * Math.PI * 2)] as [number, number, number]);
  useFrame(() => {
    const iceFrac = live.m > 0 ? live.ice / live.m : 0;
    const waterFrac = live.m > 0 ? live.water / live.m : 0;
    if (ice.current) {
      const sz = 0.55 * Math.cbrt(iceFrac);
      ice.current.visible = iceFrac > 0.002;
      ice.current.scale.setScalar(Math.max(0.001, sz));
      ice.current.position.set(0, -0.7 + Math.max(0.02, waterFrac * 0.9) * 0.6 + sz / 2, 0);
    }
    if (water.current) {
      const h = Math.max(0.001, waterFrac * 0.9);
      water.current.visible = waterFrac > 0.002;
      water.current.scale.set(1, h, 1);
      water.current.position.set(0, -0.7 + h / 2, 0);
    }
    heater.current?.color.set(mode === "heat" && live.power > 0 ? palette.vermilion : plate.rule);
    if (heater.current) heater.current.opacity = mode === "heat" ? 0.35 + 0.65 * Math.min(1, live.power / 2000) : 0.4;
    const m = bub.current;
    if (m) {
      const boiling = live.phase === "boiling";
      const waterH = waterFrac * 0.9;
      seeds.forEach((s, i) => {
        const u = (s.o + live.t * 0.6) % 1;
        const inWater = boiling && waterH > 0.02;
        const y = inWater ? -0.7 + u * waterH : -0.7 + waterH + u * 1.4; // bubbles in water, or steam above
        obj.position.set(s.x * (inWater ? 1 : 0.6 + u * 0.5), y, s.z * (inWater ? 1 : 0.6 + u * 0.5));
        obj.scale.setScalar(boiling || live.phase === "steam" || (mode === "cool" && live.T > 70) ? (inWater ? 0.6 + u : 1.2 * (1 - u)) : 0.0001);
        obj.updateMatrix();
        m.setMatrixAt(i, obj.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
    if (label.current) label.current.textContent = { ice: "warming the ice", melting: "melting: temperature stays at 0 °C", water: "warming the water", boiling: "boiling: temperature stays at 100 °C", steam: "warming the steam" }[live.phase];
  });
  return (
    <group>
      <Line points={ring(-0.7)} color={palette.paper} lineWidth={1} />
      <Line points={ring(0.7)} color={palette.paper} lineWidth={1} />
      <Line points={[[-R, -0.7, 0], [-R, 0.7, 0]]} color={palette.paper} lineWidth={1} />
      <Line points={[[R, -0.7, 0], [R, 0.7, 0]]} color={palette.paper} lineWidth={1} />
      <mesh ref={water}>
        <cylinderGeometry args={[R * 0.97, R * 0.97, 1, 40]} />
        <meshBasicMaterial color={palette.cobalt} transparent opacity={0.4} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={ice}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={palette.paper} transparent opacity={0.85} toneMapped={false} />
      </mesh>
      <instancedMesh ref={bub} args={[undefined, undefined, BUBBLES]} frustumCulled={false}>
        <sphereGeometry args={[0.025, 8, 6]} />
        <meshBasicMaterial color={palette.paper} transparent opacity={0.6} toneMapped={false} />
      </instancedMesh>
      <mesh position={[0, -0.78, 0]}>
        <cylinderGeometry args={[R * 1.1, R * 1.1, 0.06, 40]} />
        <meshBasicMaterial ref={heater} color={palette.vermilion} transparent toneMapped={false} />
      </mesh>
      {mode === "heat" && (
        <group position={[0, -1.05, 0]}>
          <Html center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
            <div ref={label} className="num whitespace-nowrap text-[11px] text-plate-muted" />
          </Html>
        </group>
      )}
    </group>
  );
}

/** Two rails end to end; the gap closes as they warm. The gap is drawn 60× larger. */
function Rails({ live }: { live: HeatLive }) {
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const txt = useRef<HTMLDivElement>(null);
  const GAP0 = 6; // mm at the laying temperature
  useFrame(() => {
    const grow = expansion(12, live.dT) * 1000; // mm, each 12 m rail
    const gap = GAP0 - grow;
    const shown = Math.max(0, gap) * 0.06; // world units (60× magnified relative to 1 mm = 0.001 world)
    const buckle = gap < 0 ? Math.min(0.25, -gap * 0.05) : 0;
    left.current?.position.set(-shown / 2, 0, 0);
    right.current?.position.set(shown / 2, 0, 0);
    left.current?.rotation.set(0, 0, buckle);
    right.current?.rotation.set(0, 0, -buckle);
    if (txt.current) txt.current.textContent = gap >= 0 ? `gap ${gap.toFixed(2)} mm (drawn ×60)` : `no gap left: the rails push and buckle`;
  });
  const rail = (dir: number) => (
    <group>
      <mesh position={[dir * 0.95, 0, 0]}>
        <boxGeometry args={[1.9, 0.12, 0.12]} />
        <meshBasicMaterial color={plate.faint} toneMapped={false} />
      </mesh>
      <lineSegments position={[dir * 0.95, 0, 0]}>
        <edgesGeometry args={[new THREE.BoxGeometry(1.9, 0.12, 0.12)]} />
        <lineBasicMaterial color={palette.paper} toneMapped={false} />
      </lineSegments>
    </group>
  );
  return (
    <group>
      <group ref={left}>{rail(-1)}</group>
      <group ref={right}>{rail(1)}</group>
      <Line points={[[-2.1, -0.18, 0], [2.1, -0.18, 0]]} color={plate.rule} lineWidth={1} />
      <group position={[0, 0.45, 0]}>
        <Html center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-vermilion" />
        </Html>
      </group>
      <Label3D position={[0, -0.5, 0]} tone="muted">
        two 12 m steel rails, laid with a 6 mm gap
      </Label3D>
    </group>
  );
}

export function HeatingWorld({ live, mode, drive }: { live: HeatLive; mode: HeatMode; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  if (mode === "rail") return <Rails live={live} />;
  return (
    <group position={[-0.3, 0, 0]}>
      <Beaker live={live} mode={mode} />
      <Thermometer live={live} />
    </group>
  );
}

const RAIL_VIEW: [number, number, number] = [0, 1.2, 4.5];
const BEAKER_VIEW: [number, number, number] = [0.4, 0.9, 4.2];

export default function HeatingScene(props: Parameters<typeof HeatingWorld>[0] & { fill?: boolean }) {
  return (
    <SceneCanvas
      fill={props.fill}
      label={props.mode === "rail" ? "Two steel rails end to end. As they warm, the gap between them closes." : "A beaker of ice on a heater, with a thermometer. The ice warms, melts, the water warms and boils."}
      camera={{ position: props.mode === "rail" ? RAIL_VIEW : BEAKER_VIEW, fov: 39 }}
      target={[0.1, 0, 0]}
    >
      {/* Glide between the two set-ups rather than remount the canvas. */}
      <CameraGoal position={props.mode === "rail" ? RAIL_VIEW : BEAKER_VIEW} target={[0.1, 0, 0]} />
      <HeatingWorld {...props} />
    </SceneCanvas>
  );
}
