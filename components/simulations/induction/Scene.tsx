"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import { SceneHtml as Html } from "@/components/scenes/SceneHtml";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { Label3D } from "@/components/scenes/Label3D";
import { A, peakEmf, type CoilParams, type CoilState } from "./model";

/** World units per metre: the coil (radius A) is drawn with radius 0.45. */
const K = 0.45 / A;
const COIL_LEN = 0.9;
const DOTS = 42;

function helixPoint(s: number, turns: number): [number, number, number] {
  const a = s * turns * Math.PI * 2;
  return [-COIL_LEN / 2 + s * COIL_LEN, 0.45 * Math.cos(a), 0.45 * Math.sin(a)];
}

/** Field lines of a dipole along +x: r = C sin²θ (θ from the axis), in two planes. */
function useDipoleLines() {
  return useMemo(() => {
    const out: [number, number, number][][] = [];
    for (const C of [0.55, 0.85, 1.25, 1.8]) {
      for (const plane of [0, 1]) {
        for (const sgn of [1, -1]) {
          const pts: [number, number, number][] = [];
          for (let i = 1; i < 60; i++) {
            const th = (i / 60) * Math.PI;
            const r = C * Math.sin(th) ** 2;
            const x = r * Math.cos(th), y = sgn * r * Math.sin(th);
            pts.push(plane ? [x, 0, y] : [x, y, 0]);
          }
          out.push(pts);
        }
      }
    }
    return out;
  }, []);
}

function Magnet({ live, p }: { live: CoilState; p: CoilParams }) {
  const g = useRef<THREE.Group>(null);
  const lines = useDipoleLines();
  useFrame(() => {
    const m = g.current;
    if (!m) return;
    m.position.set(live.z * K, 0, 0);
    m.rotation.set(0, (p.flip ? Math.PI : 0) + live.angle, 0);
  });
  return (
    <group ref={g}>
      {/* N half (vermilion) points along +x, the direction of the moment */}
      <mesh position={[0.2, 0, 0]}>
        <boxGeometry args={[0.4, 0.22, 0.22]} />
        <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
      </mesh>
      <mesh position={[-0.2, 0, 0]}>
        <boxGeometry args={[0.4, 0.22, 0.22]} />
        <meshBasicMaterial color={palette.paper} toneMapped={false} />
      </mesh>
      <Label3D position={[0.32, 0.26, 0]} tone="accent">
        N
      </Label3D>
      <Label3D position={[-0.32, 0.26, 0]} tone="fg">
        S
      </Label3D>
      {lines.map((pts, i) => (
        <Line key={i} points={pts} color={palette.paper} lineWidth={1} transparent opacity={0.22} />
      ))}
    </group>
  );
}

function Coil({ p, live }: { p: CoilParams; live: CoilState }) {
  const turns = Math.max(6, Math.min(24, Math.round(p.N / 12)));
  const pts = useMemo(() => Array.from({ length: turns * 40 + 1 }, (_, i) => helixPoint(i / (turns * 40), turns)), [turns]);
  const dots = useRef<THREE.InstancedMesh>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const offset = useRef(0);
  const peak = Math.max(1e-9, peakEmf({ ...p, flip: false }));
  useFrame((_, dt) => {
    const d = dots.current;
    if (!d) return;
    // Dots drift along the wire at a speed proportional to the current.
    offset.current = (offset.current + (live.emf / peak) * Math.min(dt, 1 / 30) * 0.25 + 1) % 1;
    for (let i = 0; i < DOTS; i++) {
      obj.position.set(...helixPoint((i / DOTS + offset.current) % 1, turns));
      const sz = Math.abs(live.emf) / peak > 0.02 ? 1 : 0.001;
      obj.scale.setScalar(sz);
      obj.updateMatrix();
      d.setMatrixAt(i, obj.matrix);
    }
    d.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <Line points={pts} color={palette.cobalt} lineWidth={1.5} />
      <instancedMesh ref={dots} args={[undefined, undefined, DOTS]} frustumCulled={false}>
        <sphereGeometry args={[0.025, 8, 6]} />
        <meshBasicMaterial color={palette.paper} toneMapped={false} />
      </instancedMesh>
      <Label3D position={[0, 0.72, 0]} tone="second">
        {p.N} turns
      </Label3D>
    </group>
  );
}

/** Galvanometer: needle angle ∝ EMF, centre-zero so it swings both ways. */
function Meter({ p, live }: { p: CoilParams; live: CoilState }) {
  const needle = useRef<THREE.Group>(null);
  const peak = Math.max(1e-9, peakEmf({ ...p, flip: false }));
  const arc = useMemo(
    () => Array.from({ length: 41 }, (_, i) => {
      const a = Math.PI / 2 + ((i - 20) / 20) * (Math.PI / 3);
      return [0.42 * Math.cos(a), 0.42 * Math.sin(a), 0] as [number, number, number];
    }),
    [],
  );
  useFrame(() => {
    if (needle.current) needle.current.rotation.z = -Math.max(-1, Math.min(1, live.emf / peak)) * (Math.PI / 3);
  });
  return (
    <group position={[0, -1.45, 0]}>
      <Line points={arc} color={plate.muted} lineWidth={1} />
      <Line points={[[0, 0.36, 0], [0, 0.46, 0]]} color={plate.muted} lineWidth={1} />
      <group ref={needle}>
        <Line points={[[0, 0, 0], [0, 0.42, 0]]} color={palette.vermilion} lineWidth={2} />
      </group>
      <Label3D position={[0, -0.16, 0]} tone="muted">
        meter (centre zero)
      </Label3D>
      {/* wires to the coil ends */}
      <Line points={[[-0.45, 0, 0], [-0.45, 1.45 - 0.45, 0]]} color={plate.rule} lineWidth={1} />
      <Line points={[[0.45, 0, 0], [0.45, 1.45 - 0.45, 0]]} color={plate.rule} lineWidth={1} />
    </group>
  );
}

/** Lenz's law: the coil face nearest the magnet becomes a pole that opposes the change. */
function FacePole({ p, live }: { p: CoilParams; live: CoilState }) {
  const div = useRef<HTMLDivElement>(null);
  const g = useRef<THREE.Group>(null);
  const prevZ = useRef(live.z);
  const peak = Math.max(1e-9, peakEmf({ ...p, flip: false }));
  useFrame(() => {
    const d = div.current;
    if (!d || !g.current) return;
    const strong = Math.abs(live.emf) / peak > 0.08 && p.motion !== "spin";
    const right = live.z >= 0;
    g.current.position.set(right ? COIL_LEN / 2 + 0.05 : -COIL_LEN / 2 - 0.05, -0.62, 0);
    const approaching = Math.abs(live.z) < Math.abs(prevZ.current);
    prevZ.current = live.z;
    // Magnet's pole facing the coil: moment along +x (or −x if flipped).
    const north = !p.flip;
    const facing = right ? (north ? "S" : "N") : north ? "N" : "S";
    const induced = approaching ? facing : facing === "N" ? "S" : "N";
    d.style.opacity = strong ? "1" : "0";
    d.textContent = `coil face: ${induced}  (${approaching ? "repels" : "attracts"})`;
  });
  return (
    <group ref={g}>
      <Html center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <div ref={div} className="num whitespace-nowrap text-[11px] text-vermilion transition-opacity duration-200" style={{ opacity: 0 }} />
      </Html>
    </group>
  );
}

export function InductionWorld({ p, live, drive }: { p: CoilParams; live: CoilState; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return (
    <>
      <Line points={[[-3, 0, 0], [3, 0, 0]]} color={plate.faint} lineWidth={1} dashed dashSize={0.06} gapSize={0.06} />
      <Coil p={p} live={live} />
      <Magnet live={live} p={p} />
      <Meter p={p} live={live} />
      <FacePole p={p} live={live} />
    </>
  );
}

export default function InductionScene(props: Parameters<typeof InductionWorld>[0] & { fill?: boolean }) {
  return (
    <SceneCanvas
      fill={props.fill}
      label="A bar magnet moving through a coil of wire. A meter shows the current induced in the coil."
      camera={{ position: [0.8, 1.2, 6.4], fov: 40 }}
      target={[0, -0.35, 0]}
    >
      <InductionWorld {...props} />
    </SceneCanvas>
  );
}
