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
import { GAPS, W0, depletionWidth, diodeCurrent, rectify, type Rectifier } from "./model";

export type DiodeMode = "bands" | "crystal" | "junction" | "rectifier";
export type Dope = "none" | "n" | "p";

const NC = 50;
type Walkers = { x: Float32Array; y: Float32Array };

export type DiodeLive = {
  V: number;
  kind: Rectifier;
  /** Electron–hole pairs shown in pure silicon (rises with temperature) */
  pairs: number;
  phase: number;
  holes: Walkers;
  elec: Walkers;
  seed: number;
};

const walkers = (): Walkers => ({ x: new Float32Array(NC), y: new Float32Array(NC) });

export function createDiodeLive(): DiodeLive {
  const l: DiodeLive = { V: 0, kind: "half", pairs: 2, phase: 0, holes: walkers(), elec: walkers(), seed: 11 };
  for (let i = 0; i < NC; i++) {
    l.holes.x[i] = -2 + 1.7 * rand(l);
    l.holes.y[i] = rand(l) - 0.5;
    l.elec.x[i] = 0.3 + 1.7 * rand(l);
    l.elec.y[i] = rand(l) - 0.5;
  }
  return l;
}

function rand(l: DiodeLive) {
  l.seed = (l.seed * 16807) % 2147483647;
  return l.seed / 2147483647;
}

/** Half-width of the drawn depletion layer: 0.25 at zero bias, following W ∝ √(V_bi − V). */
const halfWidth = (V: number) => (0.25 * depletionWidth(V)) / W0;
/** How strongly carriers stream across (0 below about 0.45 V, 1 near 0.75 V). */
const flowOf = (V: number) => Math.max(0, Math.min(1, Math.log10(Math.max(diodeCurrent(V), 1e-12) / 1e-6) / 4));

/** Holes wander in the p side (left), electrons in the n side; with forward bias they cross and recombine. */
export function stepCarriers(l: DiodeLive, dt: number) {
  const hw = halfWidth(l.V), flow = flowOf(l.V);
  const move = (w: Walkers, side: -1 | 1) => {
    for (let i = 0; i < NC; i++) {
      w.x[i] += (-side * flow * 0.9 + (rand(l) - 0.5) * 0.9) * dt;
      w.y[i] += (rand(l) - 0.5) * 0.9 * dt;
      if (w.y[i] > 0.46) w.y[i] = 0.46;
      if (w.y[i] < -0.46) w.y[i] = -0.46;
      const x = side * w.x[i]; // distance into its own side (positive)
      if (x > 1.98) w.x[i] = side * 1.98;
      if (flow < 0.05 && x < hw + 0.02) w.x[i] = side * (hw + 0.02); // held back by the barrier
      if (x < -hw - 0.15) {
        // crossed and recombined: the battery supplies another at the far end
        w.x[i] = side * (1.9 + 0.08 * rand(l));
        w.y[i] = rand(l) - 0.5;
      }
    }
  };
  move(l.holes, -1);
  move(l.elec, 1);
}

/** Crystal view: carriers wander anywhere in the lattice (holes more slowly than electrons). */
export function wanderAll(l: DiodeLive, dt: number) {
  const walk = (w: Walkers, speed: number) => {
    for (let i = 0; i < NC; i++) {
      w.x[i] = Math.max(-1.95, Math.min(1.95, w.x[i] + (rand(l) - 0.5) * speed * dt));
      w.y[i] = Math.max(-0.5, Math.min(0.5, w.y[i] + (rand(l) - 0.5) * speed * 0.5 * dt));
    }
  };
  walk(l.elec, 3);
  walk(l.holes, 1.6);
}

function placeWalkers(m: THREE.InstancedMesh, obj: THREE.Object3D, w: Walkers, n: number, z = 0.02) {
  for (let i = 0; i < n; i++) {
    obj.position.set(w.x[i], w.y[i], z);
    obj.updateMatrix();
    m.setMatrixAt(i, obj.matrix);
  }
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
}

const ringMat = () => <meshBasicMaterial color={palette.vermilion} side={THREE.DoubleSide} toneMapped={false} />;

// ---------------------------------------------------------------------------
// Energy bands
// ---------------------------------------------------------------------------

function BandsWorld({ live }: { live: DiodeLive }) {
  const semi = useRef<THREE.InstancedMesh>(null);
  const metal = useRef<THREE.InstancedMesh>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const cols: { x: number; name: string; gap: number; label: string }[] = [
    { x: -1.5, name: "metal", gap: -0.25, label: "bands overlap" },
    { x: 0, name: "semiconductor", gap: 0.35, label: `E_g ≈ ${GAPS.semiconductor} eV (silicon)` },
    { x: 1.5, name: "insulator", gap: 1.15, label: `E_g ≳ ${GAPS.insulator} eV` },
  ];
  useFrame(() => {
    // A few electrons in silicon's conduction band at any moment (thermally excited)
    if (semi.current) {
      for (let i = 0; i < 6; i++) {
        const on = Math.sin(live.phase * (1.3 + i * 0.37) + i * 2.1) > 0.35;
        obj.position.set(-0.35 + i * 0.14, -0.5 + 0.35 + 0.1 + 0.06 * Math.sin(live.phase * 2 + i), 0.02);
        obj.scale.setScalar(on ? 1 : 0.001);
        obj.updateMatrix();
        semi.current.setMatrixAt(i, obj.matrix);
      }
      semi.current.instanceMatrix.needsUpdate = true;
    }
    if (metal.current) {
      for (let i = 0; i < 18; i++) {
        obj.position.set(-1.88 + (i % 9) * 0.095, -0.62 + Math.floor(i / 9) * 0.1 + 0.03 * Math.sin(live.phase * 3 + i), 0.02);
        obj.scale.setScalar(1);
        obj.updateMatrix();
        metal.current.setMatrixAt(i, obj.matrix);
      }
      metal.current.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <>
      {cols.map((c) => (
        <group key={c.name} position={[c.x, 0, 0]}>
          <mesh position={[0, -0.75, 0]}>
            <planeGeometry args={[0.9, 0.5]} />
            <meshBasicMaterial color={palette.cobalt} transparent opacity={0.55} toneMapped={false} />
          </mesh>
          <mesh position={[0, -0.5 + c.gap + 0.25, -0.01]}>
            <planeGeometry args={[0.9, 0.5]} />
            <meshBasicMaterial color={palette.paper} transparent opacity={0.12} toneMapped={false} />
          </mesh>
          <Label3D position={[0, -1.15, 0]} tone="fg">{c.name}</Label3D>
          <Label3D position={[0, -1.3, 0]} tone="muted">{c.label}</Label3D>
        </group>
      ))}
      <Label3D position={[-2.15, -0.75, 0]} tone="second" align="right">valence band</Label3D>
      <Label3D position={[-2.15, 0.2, 0]} tone="muted" align="right">conduction band</Label3D>
      <instancedMesh ref={semi} args={[undefined, undefined, 6]} frustumCulled={false}>
        <sphereGeometry args={[0.03, 8, 6]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={metal} args={[undefined, undefined, 18]} frustumCulled={false}>
        <sphereGeometry args={[0.025, 8, 6]} />
        <meshBasicMaterial color={palette.paper} toneMapped={false} />
      </instancedMesh>
      <Label3D position={[0, 1.15, 0]} tone="muted">energy ↑ · gaps drawn to show which is which, not to scale</Label3D>
    </>
  );
}

// ---------------------------------------------------------------------------
// The crystal: pure, n-type, p-type
// ---------------------------------------------------------------------------

const SITES = (() => {
  const s: [number, number][] = [];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) s.push([-1.575 + i * 0.45, -0.9 + j * 0.45]);
  return s;
})();
const DOPANTS = [9, 20, 27, 14];

function CrystalWorld({ live, dope }: { live: DiodeLive; dope: Dope }) {
  const e = useRef<THREE.InstancedMesh>(null);
  const h = useRef<THREE.InstancedMesh>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const bonds = useMemo(() => {
    const pts: number[] = [];
    SITES.forEach(([x, y], i) => {
      if (i % 8 < 7) pts.push(x, y, -0.01, x + 0.45, y, -0.01);
      if (i < 32) pts.push(x, y, -0.01, x, y + 0.45, -0.01);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts), 3));
    return g;
  }, []);
  useFrame(() => {
    // Free carriers wander through the whole lattice (see wanderAll)
    const nE = dope === "n" ? 4 : dope === "p" ? 0 : live.pairs;
    const nH = dope === "p" ? 4 : dope === "n" ? 0 : live.pairs;
    if (e.current) placeWalkers(e.current, obj, { x: live.elec.x.map((x) => x * 0.88), y: live.elec.y.map((y) => y * 1.9) }, nE);
    if (h.current) placeWalkers(h.current, obj, { x: live.holes.x.map((x) => x * 0.88), y: live.holes.y.map((y) => y * 1.9) }, nH);
  });
  return (
    <>
      <lineSegments geometry={bonds}>
        <lineBasicMaterial color={plate.muted} transparent opacity={0.45} toneMapped={false} />
      </lineSegments>
      {SITES.map(([x, y], i) => {
        const doped = dope !== "none" && DOPANTS.includes(i);
        return (
          <group key={i} position={[x, y, 0]}>
            <mesh>
              <sphereGeometry args={[doped ? 0.085 : 0.07, 14, 10]} />
              <meshBasicMaterial color={doped ? (dope === "n" ? palette.cobalt : palette.vermilion) : plate.muted} toneMapped={false} />
            </mesh>
            {doped && <Label3D position={[0, 0.16, 0]} tone={dope === "n" ? "second" : "accent"}>{dope === "n" ? "P" : "B"}</Label3D>}
          </group>
        );
      })}
      <instancedMesh ref={e} args={[undefined, undefined, NC]} frustumCulled={false}>
        <sphereGeometry args={[0.035, 10, 6]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={h} args={[undefined, undefined, NC]} frustumCulled={false}>
        <ringGeometry args={[0.03, 0.05, 20]} />
        {ringMat()}
      </instancedMesh>
      <Label3D position={[0, 1.3, 0]} tone="muted">
        {dope === "n" ? "n-type: each phosphorus atom gives a free electron" : dope === "p" ? "p-type: each boron atom leaves a hole" : "pure silicon: heat frees electrons, each leaving a hole"}
      </Label3D>
      <Label3D position={[0, -1.3, 0]} tone="muted">blue dots: free electrons · red rings: holes</Label3D>
    </>
  );
}

// ---------------------------------------------------------------------------
// The p–n junction
// ---------------------------------------------------------------------------

const MAX_IONS = 160;

function JunctionWorld({ live }: { live: DiodeLive }) {
  const h = useRef<THREE.InstancedMesh>(null);
  const e = useRef<THREE.InstancedMesh>(null);
  const neg = useRef<THREE.InstancedMesh>(null);
  const pos = useRef<THREE.InstancedMesh>(null);
  const dep = useRef<THREE.Mesh>(null);
  const field = useRef<THREE.Group>(null);
  const txt = useRef<HTMLDivElement>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const hw = halfWidth(live.V);
    if (h.current) placeWalkers(h.current, obj, live.holes, NC);
    if (e.current) placeWalkers(e.current, obj, live.elec, NC);
    // Fixed ions uncovered in the depletion layer
    const fillIons = (m: THREE.InstancedMesh | null, x0: number, x1: number) => {
      if (!m) return;
      let k = 0;
      for (let x = x0 + 0.03; x < x1 - 0.01 && k < MAX_IONS; x += 0.07)
        for (let y = -0.42; y <= 0.42 && k < MAX_IONS; y += 0.12) {
          obj.position.set(x, y, 0.01);
          obj.updateMatrix();
          m.setMatrixAt(k++, obj.matrix);
        }
      m.count = k;
      m.instanceMatrix.needsUpdate = true;
    };
    fillIons(neg.current, -hw, 0);
    fillIons(pos.current, 0, hw);
    dep.current?.scale.set(2 * hw, 1, 1);
    if (field.current) field.current.scale.setScalar(Math.max(0.2, hw / 0.25) * 0.6);
    if (txt.current) {
      const I = diodeCurrent(live.V);
      const Is = Math.abs(I) >= 1e-3 ? `${(I * 1000).toFixed(2)} mA` : Math.abs(I) >= 1e-6 ? `${(I * 1e6).toFixed(2)} µA` : `${(I * 1e12).toFixed(3)} pA`;
      txt.current.textContent = `V = ${live.V >= 0 ? "+" : ""}${live.V.toFixed(2)} V (${live.V >= 0 ? "forward" : "reverse"})   ·   I = ${Is}   ·   depletion layer ${(depletionWidth(live.V)).toFixed(2)} µm`;
    }
  });
  return (
    <>
      <mesh position={[-1, 0, -0.02]}>
        <planeGeometry args={[2, 1]} />
        <meshBasicMaterial color={palette.vermilion} transparent opacity={0.08} toneMapped={false} />
      </mesh>
      <mesh position={[1, 0, -0.02]}>
        <planeGeometry args={[2, 1]} />
        <meshBasicMaterial color={palette.cobalt} transparent opacity={0.1} toneMapped={false} />
      </mesh>
      <mesh ref={dep} position={[0, 0, -0.01]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color={palette.ink} transparent opacity={0.75} toneMapped={false} />
      </mesh>
      <Line points={[[-2, -0.5, 0], [2, -0.5, 0], [2, 0.5, 0], [-2, 0.5, 0], [-2, -0.5, 0]]} color={plate.muted} lineWidth={1} />
      <instancedMesh ref={neg} args={[undefined, undefined, MAX_IONS]} frustumCulled={false}>
        <planeGeometry args={[0.035, 0.008]} />
        <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={pos} args={[undefined, undefined, MAX_IONS]} frustumCulled={false}>
        <circleGeometry args={[0.012, 8]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={h} args={[undefined, undefined, NC]} frustumCulled={false}>
        <ringGeometry args={[0.022, 0.036, 16]} />
        {ringMat()}
      </instancedMesh>
      <instancedMesh ref={e} args={[undefined, undefined, NC]} frustumCulled={false}>
        <sphereGeometry args={[0.026, 8, 6]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </instancedMesh>
      <group ref={field} position={[0, 0.66, 0]}>
        <VectorArrow quantity="field" from={[0.25, 0, 0]} vec={[-1, 0, 0]} scale={0.5} label="E" />
      </group>
      <Label3D position={[-1, 0.66, 0]} tone="accent">p side (holes)</Label3D>
      <Label3D position={[1.1, 0.66, 0]} tone="second">n side (electrons)</Label3D>
      <group position={[0, -0.75, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

// ---------------------------------------------------------------------------
// Rectifier output
// ---------------------------------------------------------------------------

const TN = 200;
function geo(n: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return g;
}
// Rewritten every frame: never culled on a stale bounding sphere.
const trace = (color: string) => Object.assign(new THREE.Line(geo(TN), new THREE.LineBasicMaterial({ color, toneMapped: false })), { frustumCulled: false });

function writeTrace(l: THREE.Line, y0: number, f: (th: number) => number, phase: number) {
  const a = l.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < TN; i++) {
    const x = -2 + (4 * i) / (TN - 1);
    a.setXYZ(i, x, y0 + 0.05 * f(2 * Math.PI * (x / 2 - phase)), 0);
  }
  a.needsUpdate = true;
}

function RectifierWorld({ live, kind }: { live: DiodeLive; kind: Rectifier }) {
  const { vin, vout } = useMemo(() => ({ vin: trace(palette.paper), vout: trace(palette.vermilion) }), []);
  useFrame(() => {
    const vp = 9; // V peak
    writeTrace(vin, 0.6, (th) => vp * Math.sin(th), live.phase);
    writeTrace(vout, -0.6, (th) => rectify(kind, vp * Math.sin(th)), live.phase);
  });
  return (
    <>
      {[0.6, -0.6].map((y) => (
        <Line key={y} points={[[-2.05, y, 0], [2.05, y, 0]]} color={plate.muted} lineWidth={1} />
      ))}
      <primitive object={vin} />
      <primitive object={vout} />
      <Label3D position={[-2.1, 0.6, 0]} tone="fg" align="right">AC in</Label3D>
      <Label3D position={[-2.1, -0.6, 0]} tone="accent" align="right">out</Label3D>
      <Label3D position={[0, 1.25, 0]} tone="muted">
        {kind === "half" ? "one diode: only the positive halves get through" : "four diodes in a bridge: both halves come out the same way"}
      </Label3D>
      <Label3D position={[0, -1.25, 0]} tone="muted">
        {kind === "half" ? "each peak loses about 0.7 V across the diode" : "each peak loses about 1.4 V: two diodes conduct at a time"}
      </Label3D>
    </>
  );
}

const VIEW: Record<DiodeMode, { position: [number, number, number]; target: [number, number, number] }> = {
  bands: { position: [0, 0, 4.3], target: [-0.2, -0.3, 0] },
  crystal: { position: [0, 0, 4.0], target: [0, 0, 0] },
  junction: { position: [0, 0, 4.0], target: [0, 0, 0] },
  rectifier: { position: [0, 0, 4.2], target: [0, 0, 0] },
};

export function DiodeWorld({ mode, live, dope = "none", kind = "half", drive }: { mode: DiodeMode; live: DiodeLive; dope?: Dope; kind?: Rectifier; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return (
    <>
      <CameraGoal {...VIEW[mode]} />
      {mode === "bands" && <BandsWorld live={live} />}
      {mode === "crystal" && <CrystalWorld live={live} dope={dope} />}
      {mode === "junction" && <JunctionWorld live={live} />}
      {mode === "rectifier" && <RectifierWorld live={live} kind={kind} />}
    </>
  );
}

export default function DiodeScene(props: Parameters<typeof DiodeWorld>[0] & { fill?: boolean; className?: string }) {
  const v = VIEW[props.mode];
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      orbit={false}
      label="Semiconductors: energy bands, a silicon crystal with free electrons and holes, and a p–n junction whose depletion layer narrows and widens with the applied voltage."
      camera={{ position: v.position, fov: 36 }}
      target={v.target}
    >
      <DiodeWorld {...props} />
    </SceneCanvas>
  );
}
