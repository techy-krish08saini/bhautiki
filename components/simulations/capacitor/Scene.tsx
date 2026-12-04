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
import { capacitance, equipotentialRadius, plateState, pointField, pointPotential, type PlateParams } from "./model";

export type CapMode = "charge" | "conductor" | "plates";

/** Source charge for the point-charge views, C. */
const QS = 1e-9;
/** Test charge, C. */
const Q0 = 0.1e-9;
/** World units per cm (point-charge views). */
const W = 0.14;
/** Equipotentials in equal steps of 90 V: they crowd together where the field is strong. */
const LEVELS = [540, 450, 360, 270, 180, 90];
/** Conductor radius, cm. */
const RC = 3;
/** Charge on the default capacitor (100 cm², 2 mm, 12 V): sets how many dots a charge gets. */
const QREF = capacitance({ A: 100, d: 2, K: 1, slab: 0 }) * 12;

/** Everything the scene reads each frame. Mutated by the lab or the concept driver. */
export type CapLive = {
  /** Test charge distance from the source, cm (0 hides it) */
  r: number;
  /** Test charge angle round the source, rad */
  a: number;
  p: PlateParams;
  connected: boolean;
  /** Charge kept on the plates once the battery is removed, C */
  Qiso: number;
  /** Show the energy density between the plates */
  energy: boolean;
};

export function createCapLive(p: PlateParams): CapLive {
  return { r: 0, a: 0, p: { ...p }, connected: true, Qiso: 0, energy: false };
}

const ringPts = (r: number, n = 128) =>
  Array.from({ length: n + 1 }, (_, i) => [r * Math.cos((i / n) * Math.PI * 2), r * Math.sin((i / n) * Math.PI * 2), 0] as [number, number, number]);

// ---------------------------------------------------------------------------
// Point charge and conductor
// ---------------------------------------------------------------------------

function ChargeWorld({ live, conductor, gradient }: { live: CapLive; conductor: boolean; gradient: boolean }) {
  const test = useRef<THREE.Group>(null);
  const txt = useRef<HTMLDivElement>(null);
  const rMin = conductor ? RC : 0;
  const rings = LEVELS.map((V) => ({ V, r: equipotentialRadius(QS, V) * 100 })).filter((x) => x.r > rMin + 0.05);
  const radial = useMemo(
    () => Array.from({ length: 16 }, (_, i) => {
      const t = (i / 16) * Math.PI * 2 + 0.1;
      const r0 = (conductor ? RC : 0.9) * W;
      return [[Math.cos(t) * r0, Math.sin(t) * r0, 0], [Math.cos(t) * 1.75, Math.sin(t) * 1.75, 0]] as [number, number, number][];
    }),
    [conductor],
  );
  const surface = useMemo(() => {
    // + charges spread evenly over the conductor's surface (Fibonacci lattice)
    const pts: [number, number, number][] = [];
    const n = 70, phi = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y);
      pts.push([Math.cos(phi * i) * r * RC * W, y * RC * W, Math.sin(phi * i) * r * RC * W]);
    }
    return pts;
  }, []);

  useFrame(() => {
    const g = test.current;
    if (!g) return;
    g.visible = live.r > 0;
    if (!g.visible) return;
    g.position.set(Math.cos(live.a) * live.r * W, Math.sin(live.a) * live.r * W, 0);
    const V = pointPotential(QS, live.r / 100);
    if (txt.current) txt.current.textContent = `V = ${V.toFixed(0)} V   ·   W = q₀V = ${(Q0 * V * 1e9).toFixed(0)} nJ`;
  });

  return (
    <>
      {radial.map((pts, i) => (
        <Line key={i} points={pts} color={plate.muted} lineWidth={1} transparent opacity={0.45} />
      ))}
      {rings.map(({ V, r }, i) => (
        <group key={V}>
          <Line points={ringPts(r * W)} color={palette.cobalt} lineWidth={1.4} transparent opacity={0.85} />
          {(i % 2 === 0 || conductor) && (
            <Label3D position={[Math.cos(-0.9) * r * W + 0.05, Math.sin(-0.9) * r * W - 0.02, 0]} tone="second" align="left">
              {V} V
            </Label3D>
          )}
        </group>
      ))}
      {conductor ? (
        <>
          <mesh>
            <sphereGeometry args={[RC * W, 40, 24]} />
            <meshBasicMaterial color={plate.faint} transparent opacity={0.65} toneMapped={false} />
          </mesh>
          {surface.map((p, i) => (
            <mesh key={i} position={p}>
              <sphereGeometry args={[0.018, 6, 4]} />
              <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
            </mesh>
          ))}
          <Label3D position={[0, 0.02, 0]} tone="fg">E = 0 inside</Label3D>
          <Label3D position={[0, -0.12, 0]} tone="muted">
            V = {pointPotential(QS, RC / 100).toFixed(0)} V everywhere inside
          </Label3D>
          <Label3D position={[0, RC * W + 0.16, 0]} tone="accent">charge sits on the surface</Label3D>
        </>
      ) : (
        <>
          <mesh>
            <sphereGeometry args={[0.09, 24, 16]} />
            <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
          </mesh>
          <Label3D position={[0, 0.2, 0]} tone="accent">+1 nC</Label3D>
        </>
      )}
      {gradient &&
        [1.66, 2.5, 5].map((r) => (
          <VectorArrow
            key={r}
            quantity="field"
            thickness={1.6}
            label={`E = ${(pointField(QS, r / 100) / 1000).toFixed(1)} kV/m`}
            from={[Math.cos(0.55) * r * W, Math.sin(0.55) * r * W, 0]}
            vec={[Math.cos(0.55) * pointField(QS, r / 100), Math.sin(0.55) * pointField(QS, r / 100), 0]}
            scale={0.45 / pointField(QS, 0.0166)}
          />
        ))}
      <group ref={test} visible={false}>
        <mesh>
          <sphereGeometry args={[0.05, 16, 10]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
        <Html center position={[0, -0.16, 0]}>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
        <Label3D position={[0, 0.13, 0]} tone="muted">test charge q₀</Label3D>
      </group>
    </>
  );
}

// ---------------------------------------------------------------------------
// Parallel plates
// ---------------------------------------------------------------------------

const MAX_DOTS = 60;
const MAX_LINES = 36;
/** Deterministic, evenly scattered points in the unit square (−0.45…0.45). */
const SPOTS = Array.from({ length: MAX_DOTS }, (_, i) => {
  const u = ((i * 0.618034) % 1) - 0.5, v = ((i * 0.7548777 + 0.31) % 1) - 0.5;
  return [u * 0.9, v * 0.9] as const;
});
/** Field-line positions on a grid, centre outwards so a few lines spread evenly. */
const GRID = (() => {
  const g: [number, number][] = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) g.push([(i - 2.5) / 6.5, (j - 2.5) / 6.5]);
  return g.sort((a, b) => Math.hypot(...a) - Math.hypot(...b) || Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
})();

/** Drawn sizes (not to scale: the gap is exaggerated so you can see into it). */
const plateSide = (p: PlateParams) => Math.sqrt(p.A) * 0.07;
const gapOf = (p: PlateParams) => 0.3 + p.d * 0.1;

function placeDots(m: THREE.InstancedMesh, obj: THREE.Object3D, n: number, x: number, s: number) {
  for (let i = 0; i < n; i++) {
    obj.position.set(x, SPOTS[i][0] * s, SPOTS[i][1] * s);
    obj.updateMatrix();
    m.setMatrixAt(i, obj.matrix);
  }
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
}

/** Field lines straight across the gap; only `through` of them cross the slab. */
function drawFieldLines(lines: THREE.LineSegments, p: PlateParams, nl: number, through: number, g: number, t: number, s: number) {
  const a = lines.geometry.attributes.position as THREE.BufferAttribute;
  let k = 0;
  const seg = (x0: number, x1: number, y: number, z: number) => {
    a.setXYZ(k++, x0, y, z);
    a.setXYZ(k++, x1, y, z);
  };
  for (let i = 0; i < nl; i++) {
    const y = GRID[i][0] * s, z = GRID[i][1] * s;
    if (p.slab > 0.01) {
      seg(-g / 2, -t / 2, y, z);
      seg(t / 2, g / 2, y, z);
      if (i < through) seg(-t / 2, t / 2, y, z);
    } else seg(-g / 2, g / 2, y, z);
  }
  a.needsUpdate = true;
  lines.geometry.setDrawRange(0, k);
}

/** Wires from each plate up to the battery, with a gap when it is removed. */
function drawWires(wires: THREE.LineSegments, connected: boolean, g: number, s: number, top: number) {
  const w = wires.geometry.attributes.position as THREE.BufferAttribute;
  const gap = connected ? 0.06 : 0.25;
  const xl = -g / 2 - 0.02, xr = g / 2 + 0.02;
  [[xl, s / 2], [xl, top], [xl, top], [-gap, top], [xr, s / 2], [xr, top], [xr, top], [gap, top]].forEach(([x, y], i) => w.setXYZ(i, x, y, 0));
  w.needsUpdate = true;
}

function PlatesWorld({ live }: { live: CapLive }) {
  const left = useRef<THREE.Mesh>(null);
  const right = useRef<THREE.Mesh>(null);
  const slab = useRef<THREE.Mesh>(null);
  const tint = useRef<THREE.Mesh>(null);
  const plus = useRef<THREE.InstancedMesh>(null);
  const minus = useRef<THREE.InstancedMesh>(null);
  const bPlus = useRef<THREE.InstancedMesh>(null);
  const bMinus = useRef<THREE.InstancedMesh>(null);
  const battery = useRef<THREE.Group>(null);
  const txt = useRef<HTMLDivElement>(null);
  const label = useRef<THREE.Group>(null);
  const slabLabel = useRef<THREE.Group>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const { lines, wires } = useMemo(() => {
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_LINES * 3 * 2 * 3), 3));
    const wg = new THREE.BufferGeometry();
    wg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
    return {
      // Rewritten every frame, so never culled on a stale bounding sphere.
      lines: Object.assign(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: palette.paper, transparent: true, opacity: 0.7, toneMapped: false })), { frustumCulled: false }),
      wires: Object.assign(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: plate.muted, toneMapped: false })), { frustumCulled: false }),
    };
  }, []);

  useFrame(() => {
    const p = live.p;
    const s = plateSide(p), g = gapOf(p), t = g * p.slab;
    const st = plateState(p, live.connected, live.Qiso);
    left.current?.scale.set(0.04, s, s);
    left.current?.position.set(-g / 2 - 0.02, 0, 0);
    right.current?.scale.set(0.04, s, s);
    right.current?.position.set(g / 2 + 0.02, 0, 0);
    if (slab.current) {
      slab.current.visible = p.slab > 0.01;
      slab.current.scale.set(Math.max(t, 1e-3), s * 0.96, s * 0.96);
    }
    if (slabLabel.current) {
      slabLabel.current.visible = p.slab > 0.01;
      slabLabel.current.position.set(0, -s / 2 - 0.12, s / 2);
    }
    if (tint.current) {
      tint.current.visible = live.energy;
      tint.current.scale.set(g, s, s);
      // Energy density ½ε₀E², shown as brightness (relative to the default capacitor at 12 V)
      const u = st.Eair / (12 / 0.002);
      (tint.current.material as THREE.MeshBasicMaterial).opacity = Math.min(0.55, 0.12 * u * u);
    }
    const ratio = Math.abs(st.Q) / QREF;
    const n = Math.min(MAX_DOTS, Math.round(30 * ratio));
    if (plus.current) placeDots(plus.current, obj, n, -g / 2 + 0.012, s);
    if (minus.current) placeDots(minus.current, obj, n, g / 2 - 0.012, s);
    // Bound charges on the slab faces: the slab's polarisation cancels part of the field inside it.
    const nb = p.slab > 0.01 ? Math.round(n * (1 - 1 / p.K)) : 0;
    if (bMinus.current) placeDots(bMinus.current, obj, nb, -t / 2 + 0.01, s * 0.96);
    if (bPlus.current) placeDots(bPlus.current, obj, nb, t / 2 - 0.01, s * 0.96);
    // Field lines: as many as the charge allows; only 1/K of them continue through the slab.
    const nl = Math.min(MAX_LINES, Math.round(12 * ratio));
    const through = Math.round(nl / p.K);
    drawFieldLines(lines, p, nl, through, g, t, s);
    const top = s / 2 + 0.35;
    drawWires(wires, live.connected, g, s, top);
    if (battery.current) {
      battery.current.visible = live.connected;
      battery.current.position.set(0, top, 0);
    }
    label.current?.position.set(0, -s / 2 - 0.3, 0);
    if (txt.current) {
      txt.current.textContent = `C = ${(st.C * 1e12).toFixed(1)} pF   ·   Q = ${(st.Q * 1e9).toFixed(2)} nC   ·   V = ${st.V.toFixed(1)} V   ·   U = ${(st.U * 1e9).toFixed(1)} nJ`;
    }
  });

  const dot = (color: string, r: number, opacity = 1) => (
    <>
      <sphereGeometry args={[r, 6, 4]} />
      <meshBasicMaterial color={color} transparent={opacity < 1} opacity={opacity} toneMapped={false} />
    </>
  );

  return (
    <>
      <mesh ref={left}>
        <boxGeometry />
        <meshBasicMaterial color={palette.paper} transparent opacity={0.22} toneMapped={false} />
      </mesh>
      <mesh ref={right}>
        <boxGeometry />
        <meshBasicMaterial color={palette.paper} transparent opacity={0.22} toneMapped={false} />
      </mesh>
      <mesh ref={tint} visible={false}>
        <boxGeometry />
        <meshBasicMaterial color={palette.vermilion} transparent opacity={0.1} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={slab} visible={false}>
        <boxGeometry />
        <meshBasicMaterial color={palette.cobalt} transparent opacity={0.3} depthWrite={false} toneMapped={false} />
      </mesh>
      <instancedMesh ref={plus} args={[undefined, undefined, MAX_DOTS]} frustumCulled={false}>
        {dot(palette.vermilion, 0.022)}
      </instancedMesh>
      <instancedMesh ref={minus} args={[undefined, undefined, MAX_DOTS]} frustumCulled={false}>
        {dot(palette.cobalt, 0.022)}
      </instancedMesh>
      <instancedMesh ref={bMinus} args={[undefined, undefined, MAX_DOTS]} frustumCulled={false}>
        {dot(palette.cobalt, 0.014, 0.7)}
      </instancedMesh>
      <instancedMesh ref={bPlus} args={[undefined, undefined, MAX_DOTS]} frustumCulled={false}>
        {dot(palette.vermilion, 0.014, 0.7)}
      </instancedMesh>
      <primitive object={lines} />
      <primitive object={wires} />
      <group ref={battery}>
        <Line points={[[-0.06, -0.12, 0], [-0.06, 0.12, 0]]} color={palette.paper} lineWidth={2} />
        <Line points={[[0.06, -0.06, 0], [0.06, 0.06, 0]]} color={palette.paper} lineWidth={3} />
        <Label3D position={[0, 0.24, 0]} tone="muted">battery</Label3D>
      </group>
      <group ref={slabLabel} visible={false}>
        <Label3D tone="second">dielectric slab</Label3D>
      </group>
      <group ref={label}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

const VIEW: Record<"charge" | "plates", { position: [number, number, number]; target: [number, number, number] }> = {
  charge: { position: [0.5, -1.6, 3.6], target: [0, 0, 0] },
  plates: { position: [1.7, 0.85, 2.6], target: [0, 0.05, 0] },
};

export function CapacitorWorld({ mode, live, gradient = false, drive }: { mode: CapMode; live: CapLive; gradient?: boolean; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const view = VIEW[mode === "plates" ? "plates" : "charge"];
  return (
    <>
      <CameraGoal {...view} />
      {mode === "plates" ? <PlatesWorld live={live} /> : <ChargeWorld live={live} conductor={mode === "conductor"} gradient={gradient} />}
    </>
  );
}

export default function CapacitorScene(props: Parameters<typeof CapacitorWorld>[0] & { fill?: boolean; className?: string }) {
  const view = VIEW[props.mode === "plates" ? "plates" : "charge"];
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      label={
        props.mode === "plates"
          ? "A parallel-plate capacitor: charges on the plates, field lines between them, and a dielectric slab that can slide in."
          : "A point charge with circles of equal potential around it. The circles crowd together near the charge, where the field is strongest."
      }
      camera={{ position: view.position, fov: 36 }}
      target={view.target}
    >
      <CapacitorWorld {...props} />
    </SceneCanvas>
  );
}
