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
import { wavelengthColor } from "@/lib/physics/light";
import { METALS, current, deBroglie, kMax, photonEnergy, type PhotoParams } from "./model";

export type PhotoMode = "cell" | "debroglie";

const MAXP = 60, MAXE = 160;
const CATH = -1, ANODE = 1, GAP = ANODE - CATH;
/** Lamp position and where its beam lands on the cathode. */
const LAMP: [number, number] = [-2.3, 1.4], SPOT: [number, number] = [-0.97, 0.15];
/** v² = 2·C·K (world²/s² per eV): the visual speed scale. */
const C = 0.7;

export type PhotoLive = {
  p: PhotoParams;
  /** Photons in flight: progress 0–1 along the beam, and a random offset */
  ph: { n: number; s: Float32Array; o: Float32Array };
  /** Electrons: x, y, vx; alive flag */
  el: { x: Float32Array; y: Float32Array; v: Float32Array; alive: Uint8Array };
  emitAcc: number;
  /** Electrons reaching the anode, smoothed (per second) */
  rate: number;
  /** De Broglie: accelerating voltage */
  kV: number;
  seed: number;
};

export function createPhotoLive(p: PhotoParams): PhotoLive {
  return {
    p: { ...p },
    ph: { n: 0, s: new Float32Array(MAXP), o: new Float32Array(MAXP) },
    el: { x: new Float32Array(MAXE), y: new Float32Array(MAXE), v: new Float32Array(MAXE), alive: new Uint8Array(MAXE) },
    emitAcc: 0,
    rate: 0,
    kV: 100,
    seed: 7,
  };
}

function rand(l: PhotoLive) {
  l.seed = (l.seed * 16807) % 2147483647;
  return l.seed / 2147483647;
}

/** Photons fly from the lamp; each that lands may free one electron with K ∈ [0, K_max]. */
export function stepPhoto(l: PhotoLive, dt: number) {
  const ph = l.ph, el = l.el;
  // New photons: rate ∝ intensity
  l.emitAcc += dt * 0.25 * l.p.intensity;
  while (l.emitAcc >= 1 && ph.n < MAXP) {
    l.emitAcc -= 1;
    ph.s[ph.n] = 0;
    ph.o[ph.n] = rand(l) - 0.5;
    ph.n++;
  }
  if (l.emitAcc > 1) l.emitAcc = 1;
  const K = kMax(l.p);
  for (let i = 0; i < ph.n; i++) {
    ph.s[i] += dt * 1.6;
    if (ph.s[i] >= 1) {
      // absorbed at the cathode
      if (K > 0) {
        for (let j = 0; j < MAXE; j++)
          if (!el.alive[j]) {
            el.alive[j] = 1;
            el.x[j] = CATH + 0.03;
            el.y[j] = SPOT[1] + ph.o[i] * 0.6;
            el.v[j] = Math.sqrt(2 * C * K * rand(l));
            break;
          }
      }
      ph.s[i] = ph.s[--ph.n];
      ph.o[i] = ph.o[ph.n];
      i--;
    }
  }
  // Electrons: uniform field across the gap, a = C·V/d per eV of energy per volt
  const a = (C * l.p.V) / GAP;
  let arrived = 0;
  for (let j = 0; j < MAXE; j++) {
    if (!el.alive[j]) continue;
    el.v[j] += a * dt;
    el.x[j] += el.v[j] * dt;
    if (el.x[j] >= ANODE) {
      el.alive[j] = 0;
      arrived++;
    } else if (el.x[j] <= CATH) el.alive[j] = 0;
  }
  l.rate += (arrived / Math.max(dt, 1e-3) - l.rate) * Math.min(1, dt * 1.5);
}

function place(m: THREE.InstancedMesh, obj: THREE.Object3D, l: PhotoLive, kind: "ph" | "el") {
  let k = 0;
  if (kind === "ph") {
    for (let i = 0; i < l.ph.n; i++) {
      const s = l.ph.s[i], o = l.ph.o[i];
      obj.position.set(LAMP[0] + (SPOT[0] - LAMP[0]) * s + o * 0.15, LAMP[1] + (SPOT[1] - LAMP[1]) * s + o * 0.5 * s, 0);
      obj.updateMatrix();
      m.setMatrixAt(k++, obj.matrix);
    }
  } else {
    for (let j = 0; j < MAXE; j++) {
      if (!l.el.alive[j]) continue;
      obj.position.set(l.el.x[j], l.el.y[j], 0);
      obj.updateMatrix();
      m.setMatrixAt(k++, obj.matrix);
    }
  }
  m.count = k;
  m.instanceMatrix.needsUpdate = true;
}

function CellWorld({ live }: { live: PhotoLive }) {
  const ph = useRef<THREE.InstancedMesh>(null);
  const phMat = useRef<THREE.MeshBasicMaterial>(null);
  const el = useRef<THREE.InstancedMesh>(null);
  const txt = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLDivElement>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    if (ph.current) place(ph.current, obj, live, "ph");
    if (el.current) place(el.current, obj, live, "el");
    const nm = 2998 / live.p.f; // λ = c/f: 3×10⁸ / (f×10¹⁴) m = 3000/f nm
    phMat.current?.color.set(wavelengthColor(nm));
    if (txt.current) {
      const E = photonEnergy(live.p.f), phi = METALS[live.p.metal];
      txt.current.textContent =
        E > phi
          ? `photon hν = ${E.toFixed(2)} eV  >  φ₀ = ${phi} eV   →   K_max = ${(E - phi).toFixed(2)} eV`
          : `photon hν = ${E.toFixed(2)} eV  <  φ₀ = ${phi} eV   →   no electrons, however bright`;
    }
    if (meter.current) meter.current.textContent = `V = ${live.p.V >= 0 ? "+" : ""}${live.p.V.toFixed(2)} V   ·   I = ${current(live.p).toFixed(1)} µA`;
  });
  const tube = useMemo(() => Array.from({ length: 81 }, (_, i) => [1.55 * Math.cos((i / 80) * Math.PI * 2), 0.95 * Math.sin((i / 80) * Math.PI * 2), 0] as [number, number, number]), []);
  return (
    <>
      <Line points={tube} color={plate.muted} lineWidth={1} transparent opacity={0.5} />
      <mesh position={[CATH - 0.03, 0, 0]}>
        <boxGeometry args={[0.06, 1.2, 0.5]} />
        <meshBasicMaterial color={palette.paper} transparent opacity={0.6} toneMapped={false} />
      </mesh>
      <mesh position={[ANODE + 0.03, 0, 0]}>
        <boxGeometry args={[0.06, 1.2, 0.5]} />
        <meshBasicMaterial color={plate.muted} transparent opacity={0.6} toneMapped={false} />
      </mesh>
      <mesh position={[LAMP[0], LAMP[1], 0]}>
        <sphereGeometry args={[0.1, 16, 10]} />
        <meshBasicMaterial color={palette.paper} toneMapped={false} />
      </mesh>
      <Label3D position={[LAMP[0], LAMP[1] + 0.22, 0]} tone="muted">lamp</Label3D>
      <Label3D position={[CATH, -0.78, 0]} tone="muted">metal plate</Label3D>
      <Label3D position={[ANODE, -0.78, 0]} tone="muted">collector</Label3D>
      <instancedMesh ref={ph} args={[undefined, undefined, MAXP]} frustumCulled={false}>
        <sphereGeometry args={[0.03, 8, 6]} />
        <meshBasicMaterial ref={phMat} color={palette.paper} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={el} args={[undefined, undefined, MAXE]} frustumCulled={false}>
        <sphereGeometry args={[0.025, 8, 6]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </instancedMesh>
      <group position={[0, 1.2, 0]}>
        <Html center>
          <div ref={meter} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
      <group position={[0, -1.25, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-vermilion" />
        </Html>
      </group>
    </>
  );
}

// ---------------------------------------------------------------------------
// Electron diffraction
// ---------------------------------------------------------------------------

const ring = (r: number) => Array.from({ length: 73 }, (_, i) => [1.6, r * Math.cos((i / 72) * Math.PI * 2), r * Math.sin((i / 72) * Math.PI * 2)] as [number, number, number]);

function DiffractionWorld({ live }: { live: PhotoLive }) {
  const rings = useRef<(THREE.Group | null)[]>([]);
  const txt = useRef<HTMLDivElement>(null);
  const atoms = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = 0; k < 2; k++) pts.push([-0.1 + k * 0.12, i * 0.12, j * 0.12]);
    return pts;
  }, []);
  useFrame(() => {
    // Ring radius ∝ λ (small angles): halve λ and the rings shrink to half.
    const s = deBroglie(live.kV) / deBroglie(100);
    rings.current.forEach((g, i) => g?.scale.set(1, s * (i + 1), s * (i + 1)));
    if (txt.current) txt.current.textContent = `V = ${live.kV.toFixed(0)} V   ·   λ = h/√(2meV) = ${deBroglie(live.kV).toFixed(3)} nm`;
  });
  return (
    <>
      <mesh position={[-2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.12, 0.12, 0.5, 20]} />
        <meshBasicMaterial color={plate.muted} transparent opacity={0.6} toneMapped={false} />
      </mesh>
      <Label3D position={[-2, 0.3, 0]} tone="muted">electron gun</Label3D>
      <Line points={[[-1.75, 0, 0], [1.6, 0, 0]]} color={palette.cobalt} lineWidth={2} transparent opacity={0.6} />
      {atoms.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.022, 8, 6]} />
          <meshBasicMaterial color={plate.muted} toneMapped={false} />
        </mesh>
      ))}
      <Label3D position={[0, 0.48, 0]} tone="muted">thin crystal</Label3D>
      <mesh position={[1.62, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[2, 2]} />
        <meshBasicMaterial color={plate.faint} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <group
          key={i}
          ref={(g) => {
            rings.current[i] = g;
          }}
        >
          <Line points={ring(0.28)} color={palette.cobalt} lineWidth={2.5 - i * 0.6} transparent opacity={0.9 - i * 0.25} />
        </group>
      ))}
      <group position={[0, -1.2, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

const VIEW: Record<PhotoMode, { position: [number, number, number]; target: [number, number, number] }> = {
  cell: { position: [0.2, 0.4, 4.3], target: [-0.2, 0, 0] },
  debroglie: { position: [-1.4, 1.2, 3.6], target: [0.1, 0, 0] },
};

export function PhotoWorld({ mode, live, drive }: { mode: PhotoMode; live: PhotoLive; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return (
    <>
      <CameraGoal {...VIEW[mode]} />
      {mode === "cell" ? <CellWorld live={live} /> : <DiffractionWorld live={live} />}
    </>
  );
}

export default function PhotoScene(props: Parameters<typeof PhotoWorld>[0] & { fill?: boolean; className?: string }) {
  const v = VIEW[props.mode];
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      label={
        props.mode === "cell"
          ? "A photocell: photons from a lamp strike a metal plate and knock out electrons, which cross to a collector unless a reverse voltage turns them back."
          : "Electrons fired through a thin crystal make diffraction rings on a screen, as waves do."
      }
      camera={{ position: v.position, fov: 36 }}
      target={v.target}
    >
      <PhotoWorld {...props} />
    </SceneCanvas>
  );
}
