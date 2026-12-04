"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { CameraGoal } from "@/components/scenes/CameraGoal";
import { Label3D } from "@/components/scenes/Label3D";
import { SceneHtml as Html } from "@/components/scenes/SceneHtml";
import { VectorArrow } from "@/components/scenes/VectorArrow";
import { createElectrons, meanVx, solveCircuit, stepElectrons, type CircuitKind, type CircuitParams, type DriftParams, type Electrons } from "./model";

export type CircuitMode = CircuitKind | "wire";
type P2 = [number, number];
type Comp = { kind: "R" | "cell" | "G"; at: number };
type Drawn = { id: string; path: P2[]; comp: Comp; name: string };

/** Where each branch runs (from its node a to node b) and where its component sits. */
const LAYOUT: Record<CircuitKind, Drawn[]> = {
  single: [
    { id: "cell", name: "cell", path: [[-1.2, -0.9], [-1.2, 0.9]], comp: { kind: "cell", at: 0.5 } },
    { id: "R1", name: "R", path: [[-1.2, 0.9], [1.2, 0.9], [1.2, -0.9], [-1.2, -0.9]], comp: { kind: "R", at: 0.5 } },
  ],
  parallel: [
    { id: "cell", name: "cell", path: [[0.3, -1], [-1.6, -1], [-1.6, 1]], comp: { kind: "cell", at: 2.9 / 3.9 } },
    { id: "R1", name: "R₁", path: [[-1.6, 1], [0.3, 1]], comp: { kind: "R", at: 0.5 } },
    { id: "R2", name: "R₂", path: [[0.3, 1], [0.3, -1]], comp: { kind: "R", at: 0.5 } },
    { id: "R3", name: "R₃", path: [[0.3, 1], [1.6, 1], [1.6, -1], [0.3, -1]], comp: { kind: "R", at: 0.5 } },
  ],
  bridge: [
    { id: "cell", name: "cell", path: [[1.4, 0], [2, 0], [2, -1.7], [-2, -1.7], [-2, 0], [-1.4, 0]], comp: { kind: "cell", at: 0.5 } },
    { id: "R1", name: "P", path: [[-1.4, 0], [0, 1]], comp: { kind: "R", at: 0.5 } },
    { id: "R2", name: "Q", path: [[0, 1], [1.4, 0]], comp: { kind: "R", at: 0.5 } },
    { id: "R3", name: "R", path: [[-1.4, 0], [0, -1]], comp: { kind: "R", at: 0.5 } },
    { id: "R4", name: "S", path: [[0, -1], [1.4, 0]], comp: { kind: "R", at: 0.5 } },
    { id: "G", name: "G", path: [[0, 1], [0, -1]], comp: { kind: "G", at: 0.5 } },
  ],
};

const HALF = { R: 0.26, cell: 0.07, G: 0.2 } as const;
const SPACING = 0.16;
/** World units per second for each ampere of current. */
const DOT_SPEED = 0.8;

function lengths(path: P2[]) {
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  return cum;
}

/** Point and unit direction at arc length s along a path. */
function pointAt(path: P2[], cum: number[], s: number): { p: P2; d: P2 } {
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const a = path[i - 1], b = path[i];
  const L = cum[i] - cum[i - 1] || 1;
  const u = (s - cum[i - 1]) / L;
  return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], d: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] };
}

/** The wire, broken where the component sits. */
function wirePieces(path: P2[], comp: Comp) {
  const cum = lengths(path);
  const L = cum[cum.length - 1];
  const c = comp.at * L, h = HALF[comp.kind];
  const piece = (s0: number, s1: number) => {
    const pts: [number, number, number][] = [];
    const a = pointAt(path, cum, s0).p;
    pts.push([a[0], a[1], 0]);
    for (let i = 1; i < path.length - 1; i++) if (cum[i] > s0 && cum[i] < s1) pts.push([path[i][0], path[i][1], 0]);
    const b = pointAt(path, cum, s1).p;
    pts.push([b[0], b[1], 0]);
    return pts;
  };
  return [piece(0, c - h), piece(c + h, L)];
}

function symbolPoints(path: P2[], comp: Comp): [number, number, number][][] {
  const cum = lengths(path);
  const { p, d } = pointAt(path, cum, comp.at * cum[cum.length - 1]);
  const n: P2 = [-d[1], d[0]];
  const at = (u: number, v: number): [number, number, number] => [p[0] + d[0] * u + n[0] * v, p[1] + d[1] * u + n[1] * v, 0];
  if (comp.kind === "R") {
    const h = HALF.R, teeth = 6;
    return [Array.from({ length: teeth * 2 + 1 }, (_, i) => at(-h + (i / (teeth * 2)) * 2 * h, i === 0 || i === teeth * 2 ? 0 : i % 2 ? 0.08 : -0.08))];
  }
  if (comp.kind === "cell")
    // long plate (+) towards node b, short plate (−) towards node a
    return [[at(HALF.cell, -0.17), at(HALF.cell, 0.17)], [at(-HALF.cell, -0.08), at(-HALF.cell, 0.08)]];
  return [Array.from({ length: 41 }, (_, i) => at(Math.cos((i / 40) * Math.PI * 2) * HALF.G, Math.sin((i / 40) * Math.PI * 2) * HALF.G))];
}

export type CircuitLive = {
  p: CircuitParams;
  offsets: Record<string, number>;
  /** Drift view: field strength 0–1 */
  field: number;
  electrons: Electrons;
};

export const DRIFT: DriftParams = { a: 0, tau: 0.25, vth: 1.3, half: 1.15, radius: 0.32 };

export function createCircuitLive(p: CircuitParams): CircuitLive {
  return { p: { ...p }, offsets: {}, field: 0, electrons: createElectrons(160, DRIFT, 4) };
}

function advance(live: CircuitLive, I: Record<string, number>, dt: number) {
  for (const id in I) live.offsets[id] = (live.offsets[id] ?? 0) + Math.max(-2, Math.min(2, I[id] * DOT_SPEED)) * dt;
}

function CircuitWorld({ kind, live }: { kind: CircuitKind; live: CircuitLive }) {
  const branches = LAYOUT[kind];
  const dots = useRef<THREE.InstancedMesh>(null);
  const needle = useRef<THREE.Group>(null);
  const texts = useRef<Record<string, HTMLDivElement | null>>({});
  const obj = useMemo(() => new THREE.Object3D(), []);
  const geo = useMemo(
    () =>
      branches.map((b) => {
        const cum = lengths(b.path);
        const L = cum[cum.length - 1];
        const { p, d } = pointAt(b.path, cum, b.comp.at * L);
        // Label on the outside of the component
        const side = b.id === "G" ? 1 : b.id === "R2" && kind === "parallel" ? -1 : 1;
        let n: P2 = [-d[1] * side, d[0] * side];
        if (kind !== "bridge" && Math.abs(n[0]) > 0.5) n = [Math.sign(p[0] || 1) * 1, 0];
        if (kind === "bridge" && b.id !== "G" && b.id !== "cell") n = [p[0] > 0 ? 0.6 : -0.6, p[1] > 0 ? 0.8 : -0.8];
        if (b.id === "cell" && kind === "bridge") n = [0, -1];
        return { ...b, cum, L, n: Math.max(4, Math.floor(L / SPACING)), centre: p, label: [p[0] + n[0] * 0.42, p[1] + n[1] * 0.3, 0] as [number, number, number] };
      }),
    [branches, kind],
  );
  const total = geo.reduce((a, b) => a + b.n, 0);
  const gCentre = geo.find((b) => b.id === "G")?.centre;

  useFrame((_, dt) => {
    const sol = solveCircuit(kind, live.p);
    advance(live, sol.I, Math.min(dt, 1 / 30));
    const m = dots.current;
    if (m) {
      let k = 0;
      for (const b of geo) {
        const o = live.offsets[b.id] ?? 0;
        for (let i = 0; i < b.n; i++) {
          const s = ((((i * b.L) / b.n + o) % b.L) + b.L) % b.L;
          const { p } = pointAt(b.path, b.cum, s);
          obj.position.set(p[0], p[1], 0.01);
          obj.updateMatrix();
          m.setMatrixAt(k++, obj.matrix);
        }
      }
      m.count = k;
      m.instanceMatrix.needsUpdate = true;
    }
    for (const b of geo) {
      const el = texts.current[b.id];
      if (!el) continue;
      const I = sol.I[b.id];
      const R = b.id === "cell" ? live.p.r : b.id === "G" ? 50 : live.p[b.id as "R1"];
      el.textContent =
        b.id === "cell"
          ? `ε = ${live.p.eps.toFixed(1)} V, r = ${live.p.r.toFixed(1)} Ω · I = ${I.toFixed(2)} A · V = ${sol.terminal.toFixed(2)} V`
          : b.id === "G"
            ? `I_G = ${(I * 1000).toFixed(1)} mA`
            : `${b.name} = ${R.toFixed(0)} Ω · ${Math.abs(I).toFixed(I < 0.1 ? 3 : 2)} A`;
    }
    if (needle.current) needle.current.rotation.z = -Math.max(-1.1, Math.min(1.1, (sol.I.G ?? 0) / 0.004));
  });

  return (
    <>
      {geo.map((b) => (
        <group key={b.id}>
          {wirePieces(b.path, b.comp).map((pts, i) => (
            <Line key={i} points={pts} color={plate.muted} lineWidth={1.5} />
          ))}
          {symbolPoints(b.path, b.comp).map((pts, i) => (
            <Line key={`s${i}`} points={pts} color={palette.paper} lineWidth={b.comp.kind === "cell" && i === 1 ? 4 : 2} />
          ))}
          <Html center position={b.label}>
            <div
              ref={(el) => {
                texts.current[b.id] = el;
              }}
              className={`num whitespace-nowrap text-[11px] ${b.id === "cell" ? "text-vermilion" : "text-plate-fg"}`}
            />
          </Html>
        </group>
      ))}
      {gCentre && (
        <group ref={needle} position={[gCentre[0], gCentre[1], 0.02]}>
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[0.012, 0.16, 0.01]} />
            <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
          </mesh>
        </group>
      )}
      <instancedMesh ref={dots} args={[undefined, undefined, total]} frustumCulled={false}>
        <sphereGeometry args={[0.022, 8, 6]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </instancedMesh>
      <Label3D position={[0, kind === "bridge" ? 1.55 : 1.62, 0]} tone="muted">
        blue dots: conventional current (electrons move the other way)
      </Label3D>
    </>
  );
}

// ---------------------------------------------------------------------------
// Inside a wire: random motion plus a slow drift
// ---------------------------------------------------------------------------

const IONS = (() => {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 10; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (j * j + k * k <= 1) pts.push([-1.125 + i * 0.25, j * 0.17, k * 0.17]);
  return pts;
})();

function DriftWorld({ live }: { live: CircuitLive }) {
  const ions = useRef<THREE.InstancedMesh>(null);
  const els = useRef<THREE.InstancedMesh>(null);
  const field = useRef<THREE.Group>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const avg = useRef(0);

  useFrame((_, dt) => {
    const e = live.electrons;
    const p = { ...DRIFT, a: 1.6 * live.field };
    stepElectrons(e, p, Math.min(dt, 1 / 30));
    // A running average of the electrons' mean velocity: the drift
    avg.current += (meanVx(e) - avg.current) * Math.min(1, dt * 1.5);
    const m = els.current;
    if (m) {
      for (let i = 0; i < e.n; i++) {
        obj.position.set(e.pos[i * 3], e.pos[i * 3 + 1], e.pos[i * 3 + 2]);
        obj.updateMatrix();
        m.setMatrixAt(i, obj.matrix);
      }
      m.count = e.n;
      m.instanceMatrix.needsUpdate = true;
    }
    if (field.current) field.current.visible = live.field > 0.02;
  });

  useFrame(() => {
    const m = ions.current;
    if (!m || m.userData.done) return;
    IONS.forEach((p, i) => {
      obj.position.set(...p);
      obj.updateMatrix();
      m.setMatrixAt(i, obj.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.userData.done = true;
  });

  return (
    <>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[DRIFT.radius + 0.03, DRIFT.radius + 0.03, DRIFT.half * 2, 40, 1, true]} />
        <meshBasicMaterial color={palette.paper} transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <instancedMesh ref={ions} args={[undefined, undefined, IONS.length]} frustumCulled={false}>
        <sphereGeometry args={[0.035, 10, 6]} />
        <meshBasicMaterial color={plate.muted} transparent opacity={0.5} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={els} args={[undefined, undefined, 200]} frustumCulled={false}>
        <sphereGeometry args={[0.018, 6, 4]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </instancedMesh>
      <group ref={field} visible={false}>
        <VectorArrow quantity="field" from={[0.45, 0.62, 0]} vec={[-1, 0, 0]} scale={0.9} label="E" thickness={1.5} />
        <VectorArrow quantity="velocity" get={() => ({ from: [-0.6, -0.62, 0], vec: [avg.current, 0, 0] })} scale={2.2} label="drift" />
      </group>
      <Label3D position={[0, -0.95, 0]} tone="muted">fast random motion, slow drift against E</Label3D>
      <Label3D position={[0, -1.12, 0]} tone="muted">in copper: drift ≈ 0.1 mm/s, random ≈ 10⁵ m/s</Label3D>
      <Label3D position={[0, 0.95, 0]} tone="muted">grey: the metal&apos;s ions · blue: free electrons</Label3D>
    </>
  );
}

const VIEW = {
  circuit: { position: [0.3, -0.9, 5.2] as [number, number, number], target: [0, -0.1, 0] as [number, number, number] },
  wire: { position: [0.8, 0.9, 3.4] as [number, number, number], target: [0, -0.05, 0] as [number, number, number] },
};

export function CircuitScene3D({ mode, live, drive }: { mode: CircuitMode; live: CircuitLive; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return (
    <>
      <CameraGoal {...VIEW[mode === "wire" ? "wire" : "circuit"]} />
      {mode === "wire" ? <DriftWorld live={live} /> : <CircuitWorld key={mode} kind={mode} live={live} />}
    </>
  );
}

export default function CircuitScene(props: Parameters<typeof CircuitScene3D>[0] & { fill?: boolean; className?: string }) {
  const v = VIEW[props.mode === "wire" ? "wire" : "circuit"];
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      label={
        props.mode === "wire"
          ? "Inside a metal wire: free electrons dart about at random among the ions, and drift slowly against the field."
          : "A circuit with a cell and resistors. Dots flow round each branch at a speed set by its current, with each current labelled."
      }
      camera={{ position: v.position, fov: 36 }}
      target={v.target}
    >
      <CircuitScene3D {...props} />
    </SceneCanvas>
  );
}
