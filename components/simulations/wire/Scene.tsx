"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { VectorArrow } from "@/components/scenes/VectorArrow";
import { Label3D } from "@/components/scenes/Label3D";
import { MATERIALS, stressAt, type WireParams, type WireState } from "./model";

const WL = 1.1; // world units per metre of wire
const TOP = 1.5;
const MAG = 400; // pointer-scale magnification of the extension
const PX = 1.3, PY = -1.2, PW = 2.2, PH = 1.9; // σ–ε plot box

export type WireLive = WireState & { F: number; brokeAt: number; t: number };

function Plot({ p, live }: { p: WireParams; live: WireLive }) {
  const m = MATERIALS[p.material];
  const curve = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 160; i++) {
      const e = (m.fracture * i) / 160;
      const s = stressAt(p.material, e);
      pts.push([PX + (e / m.fracture) * PW, PY + (s / (m.ultimate * 1.1)) * PH, 0]);
    }
    return pts;
  }, [p.material, m]);
  const dot = useRef<THREE.Mesh>(null);
  useFrame(() => dot.current?.position.set(PX + (live.strain / m.fracture) * PW, PY + (live.stress / (m.ultimate * 1.1)) * PH, 0.01));
  const at = (e: number) => [PX + (e / m.fracture) * PW, PY + (stressAt(p.material, e) / (m.ultimate * 1.1)) * PH, 0] as [number, number, number];
  return (
    <group>
      <Line points={[[PX, PY + PH + 0.1, 0], [PX, PY, 0], [PX + PW + 0.1, PY, 0]]} color={plate.muted} lineWidth={1} />
      <Line points={curve} color={palette.paper} lineWidth={1.5} transparent opacity={0.7} />
      <Label3D position={[PX + PW + 0.15, PY - 0.15, 0]} tone="muted">
        strain
      </Label3D>
      <Label3D position={[PX, PY + PH + 0.22, 0]} tone="muted">
        stress
      </Label3D>
      <mesh position={at(m.elastic / m.Y)}>
        <sphereGeometry args={[0.03, 10, 6]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </mesh>
      <Label3D position={[at(m.elastic / m.Y)[0] + 0.05, at(m.elastic / m.Y)[1] - 0.15, 0]} tone="second" align="left">
        elastic limit
      </Label3D>
      <Label3D position={[at(m.uStrain)[0], at(m.uStrain)[1] + 0.15, 0]} tone="muted">
        ultimate stress
      </Label3D>
      <Label3D position={[at(m.fracture)[0], PY + 0.12, 0]} tone="muted">
        breaks
      </Label3D>
      <mesh ref={dot}>
        <sphereGeometry args={[0.045, 12, 8]} />
        <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function WireWorld({ p, live, drive }: { p: WireParams; live: WireLive; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const m = MATERIALS[p.material];
  const upper = useRef<THREE.Mesh>(null);
  const lower = useRef<THREE.Mesh>(null);
  const hanger = useRef<THREE.Group>(null);
  const pointer = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const mat2 = useRef<THREE.MeshBasicMaterial>(null);
  const L0 = p.L * WL;
  const thick = 0.012 + 0.012 * p.d;

  useFrame(() => {
    const len = L0 * (1 + live.strain); // the real stretch, to scale
    const plastic = live.maxStrain > m.elastic / m.Y + 1e-9;
    const colour = plastic ? palette.vermilion : palette.paper;
    mat.current?.color.set(colour);
    mat2.current?.color.set(colour);
    let drop = 0;
    if (live.broken) {
      const t = Math.max(0, live.t - live.brokeAt);
      drop = Math.min(2.5, 0.5 * 9.8 * t * t);
    }
    // Upper piece hangs from the clamp; when broken it splits near the bottom.
    const split = live.broken ? 0.82 : 1;
    if (upper.current) {
      upper.current.scale.set(1, len * split, 1);
      upper.current.position.set(0, TOP - (len * split) / 2, 0);
    }
    if (lower.current) {
      lower.current.visible = live.broken;
      lower.current.scale.set(1, len * (1 - split), 1);
      lower.current.position.set(0, TOP - len + (len * (1 - split)) / 2 - drop, 0);
    }
    hanger.current?.position.set(0, TOP - len - drop, 0);
    // Pointer scale: the extension magnified MAG times.
    const dl = live.strain * p.L; // m
    pointer.current?.position.set(0, Math.max(-0.9, -Math.min(0.9, dl * MAG)), 0);
  });

  return (
    <group position={[-1.3, 0, 0]}>
      <mesh position={[0, TOP + 0.05, 0]}>
        <boxGeometry args={[0.8, 0.1, 0.3]} />
        <meshBasicMaterial color={plate.rule} toneMapped={false} />
      </mesh>
      <mesh ref={upper}>
        <cylinderGeometry args={[thick, thick, 1, 10]} />
        <meshBasicMaterial ref={mat} color={palette.paper} toneMapped={false} />
      </mesh>
      <mesh ref={lower} visible={false}>
        <cylinderGeometry args={[thick, thick, 1, 10]} />
        <meshBasicMaterial ref={mat2} color={palette.paper} toneMapped={false} />
      </mesh>
      <group ref={hanger}>
        <mesh position={[0, -0.18, 0]}>
          <boxGeometry args={[0.32, 0.3, 0.32]} />
          <meshBasicMaterial color={plate.faint} toneMapped={false} />
        </mesh>
        <lineSegments position={[0, -0.18, 0]}>
          <edgesGeometry args={[new THREE.BoxGeometry(0.32, 0.3, 0.32)]} />
          <lineBasicMaterial color={palette.paper} toneMapped={false} />
        </lineSegments>
      </group>
      <VectorArrow quantity="force" scale={0.6 / Math.max(1, (m.ultimate * Math.PI * (p.d / 2000) ** 2))} label="F" get={() => (live.broken || live.F < 1 ? null : { from: [0.3, TOP - p.L * WL * (1 + live.strain) - 0.18, 0], vec: [0, -live.F, 0] })} />
      {/* Magnified extension scale beside the wire */}
      <group position={[-0.55, TOP - p.L * WL - 0.18, 0]}>
        <Line points={[[0, 0.1, 0], [0, -1, 0]]} color={plate.muted} lineWidth={1} />
        {Array.from({ length: 11 }, (_, i) => (
          <Line key={i} points={[[0, (-i * 1) / 10, 0], [i % 5 === 0 ? 0.08 : 0.05, (-i * 1) / 10, 0]]} color={plate.muted} lineWidth={1} />
        ))}
        <group ref={pointer}>
          <Line points={[[0.02, 0, 0], [0.22, 0, 0]]} color={palette.vermilion} lineWidth={2} />
        </group>
        <Label3D position={[-0.05, -1.15, 0]} tone="muted">
          extension ×{MAG}
        </Label3D>
      </group>
      <Label3D position={[0, TOP + 0.22, 0]} tone="muted">
        {m.name} wire, {p.d} mm
      </Label3D>
      <group position={[1.3, 0, 0]}>
        <Plot p={p} live={live} />
      </group>
    </group>
  );
}

export default function WireScene(props: Parameters<typeof WireWorld>[0] & { fill?: boolean }) {
  return (
    <SceneCanvas
      fill={props.fill}
      label="A metal wire hanging from a clamp, stretched by a load. A graph beside it traces stress against strain."
      camera={{ position: [0.3, 0.2, 6.2], fov: 38 }}
      target={[0.3, 0.1, 0]}
    >
      <WireWorld {...props} />
    </SceneCanvas>
  );
}
