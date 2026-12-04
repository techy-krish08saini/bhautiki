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
import { dipAngle, fieldAt, poles, traceLine, type Env, type SampleKind } from "./model";

export type MagnetMode = "magnet" | "needle" | "earth";

export type MagnetLive = {
  env: Env;
  /** Show the field continuing inside the magnet */
  inside: boolean;
  /** Needle view: angle from B and its spin */
  needle: { th: number; w: number };
  /** Earth view: magnetic latitude, rad */
  lat: number;
};

export const EARTH_FIELD = 0.35;

export function createMagnetLive(): MagnetLive {
  return {
    env: { magnet: { x: -0.35, z: 0, angle: 0, L: 0.8, qm: 1 }, earth: 0, sample: { kind: "none", x: 0.95, z: 0.05, a: 0.2 } },
    inside: false,
    needle: { th: 1.2, w: 0 },
    lat: 0.6,
  };
}

const SEEDS = 18;
const MAXP = 400;
const key = (l: MagnetLive) => {
  const m = l.env.magnet, s = l.env.sample;
  return `${m.x.toFixed(3)},${m.z.toFixed(3)},${m.angle.toFixed(3)},${l.env.earth},${s.kind},${s.x},${s.z}`;
};

/** Trace every field line into one LineSegments buffer. */
function traceAll(lines: THREE.LineSegments, env: Env) {
  const a = lines.geometry.attributes.position as THREE.BufferAttribute;
  const { N } = poles(env.magnet);
  const buf = new Float32Array(MAXP * 2);
  let k = 0;
  for (let i = 0; i < SEEDS; i++) {
    const t = (i / SEEDS) * Math.PI * 2 + 0.09;
    const n = traceLine(env, N.x + 0.05 * Math.cos(t), N.z + 0.05 * Math.sin(t), buf, { max: MAXP });
    for (let j = 1; j < n; j++) {
      a.setXYZ(k++, buf[(j - 1) * 2], 0.005, buf[(j - 1) * 2 + 1]);
      a.setXYZ(k++, buf[j * 2], 0.005, buf[j * 2 + 1]);
    }
  }
  a.needsUpdate = true;
  lines.geometry.setDrawRange(0, k);
}

/** Needle positions on a grid across the table, clear of the magnet and the sample. */
function needleSpots(env: Env) {
  const out: [number, number][] = [];
  const { N, S } = poles(env.magnet);
  for (let x = -2.1; x <= 2.11; x += 0.35)
    for (let z = -1.4; z <= 1.41; z += 0.35) {
      // distance to the magnet's segment
      const vx = N.x - S.x, vz = N.z - S.z;
      const u = Math.max(0, Math.min(1, ((x - S.x) * vx + (z - S.z) * vz) / (vx * vx + vz * vz)));
      const d = Math.hypot(x - (S.x + u * vx), z - (S.z + u * vz));
      const ds = env.sample.kind === "none" ? 9 : Math.hypot(x - env.sample.x, z - env.sample.z);
      if (d > 0.22 && ds > env.sample.a + 0.12) out.push([x, z]);
    }
  return out;
}

function placeNeedles(nm: THREE.InstancedMesh, sm: THREE.InstancedMesh, obj: THREE.Object3D, spots: [number, number][], ang: Float32Array) {
  spots.forEach(([x, z], i) => {
    const c = Math.cos(ang[i]), s = Math.sin(ang[i]);
    obj.rotation.set(0, -ang[i], 0);
    obj.position.set(x + c * 0.05, 0.02, z + s * 0.05);
    obj.updateMatrix();
    nm.setMatrixAt(i, obj.matrix);
    obj.position.set(x - c * 0.05, 0.02, z - s * 0.05);
    obj.updateMatrix();
    sm.setMatrixAt(i, obj.matrix);
  });
  nm.count = sm.count = spots.length;
  nm.instanceMatrix.needsUpdate = true;
  sm.instanceMatrix.needsUpdate = true;
}

/** Each needle turns towards the local field (quickly, slightly damped). rate = 1 snaps it there. */
function relax(ang: Float32Array, spots: [number, number][], env: Env, dt: number, snap = false) {
  const f: [number, number] = [0, 0];
  spots.forEach(([x, z], i) => {
    fieldAt(env, x, z, f);
    const target = Math.atan2(f[1], f[0]);
    let d = target - ang[i];
    d = Math.atan2(Math.sin(d), Math.cos(d));
    ang[i] += snap ? d : d * Math.min(1, dt * 5);
  });
}

const SAMPLE_LOOK: Record<SampleKind, { color: string; opacity: number; label: string }> = {
  none: { color: palette.paper, opacity: 0, label: "" },
  dia: { color: palette.paper, opacity: 0.12, label: "diamagnetic: pushes lines out" },
  para: { color: palette.cobalt, opacity: 0.35, label: "paramagnetic: draws lines in" },
  ferro: { color: palette.paper, opacity: 0.6, label: "iron: gathers the lines in" },
};

function MagnetWorld({ live }: { live: MagnetLive }) {
  const bar = useRef<THREE.Group>(null);
  const sample = useRef<THREE.Mesh>(null);
  const sampleMat = useRef<THREE.MeshBasicMaterial>(null);
  const sampleTxt = useRef<HTMLDivElement>(null);
  const sampleLabel = useRef<THREE.Group>(null);
  const inside = useRef<THREE.Group>(null);
  const nm = useRef<THREE.InstancedMesh>(null);
  const sm = useRef<THREE.InstancedMesh>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const state = useRef({ key: "", spots: [] as [number, number][], ang: new Float32Array(200) });
  const lines = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SEEDS * MAXP * 2 * 3), 3));
    return Object.assign(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: palette.paper, transparent: true, opacity: 0.55, toneMapped: false })), { frustumCulled: false });
  }, []);

  useFrame((_, dt) => {
    const env = live.env, st = state.current;
    const k = key(live);
    const first = st.key === "";
    if (k !== st.key) {
      st.key = k;
      traceAll(lines, env);
      const before = st.spots.length;
      st.spots = needleSpots(env);
      // New needle positions start lined up; existing ones turn smoothly.
      if (st.spots.length !== before) relax(st.ang, st.spots, env, 0, true);
    }
    relax(st.ang, st.spots, env, Math.min(dt, 1 / 30), first);
    if (nm.current && sm.current) placeNeedles(nm.current, sm.current, obj, st.spots, st.ang);
    const m = env.magnet;
    if (bar.current) {
      bar.current.position.set(m.x, 0.04, m.z);
      bar.current.rotation.y = -m.angle;
    }
    if (inside.current) inside.current.visible = live.inside;
    const s = env.sample;
    if (sample.current && sampleMat.current) {
      sample.current.visible = s.kind !== "none";
      sample.current.position.set(s.x, 0, s.z);
      sample.current.scale.setScalar(s.a);
      sampleMat.current.color.set(SAMPLE_LOOK[s.kind].color);
      sampleMat.current.opacity = SAMPLE_LOOK[s.kind].opacity;
    }
    if (sampleLabel.current) {
      sampleLabel.current.visible = s.kind !== "none";
      sampleLabel.current.position.set(s.x, 0.02, s.z + s.a + 0.2);
    }
    if (sampleTxt.current) sampleTxt.current.textContent = SAMPLE_LOOK[s.kind].label;
  });

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[4.6, 3.2]} />
        <meshBasicMaterial color={plate.faint} transparent opacity={0.5} toneMapped={false} />
      </mesh>
      <primitive object={lines} />
      <group ref={bar}>
        <mesh position={[0.2, 0, 0]}>
          <boxGeometry args={[0.4, 0.08, 0.16]} />
          <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
        </mesh>
        <mesh position={[-0.2, 0, 0]}>
          <boxGeometry args={[0.4, 0.08, 0.16]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
        <Label3D position={[0.32, 0.12, 0]} tone="accent">N</Label3D>
        <Label3D position={[-0.32, 0.12, 0]} tone="fg">S</Label3D>
        <group ref={inside} visible={false}>
          {[-0.05, 0, 0.05].map((z) => (
            <Line key={z} points={[[-0.4, 0.05, z], [0.4, 0.05, z]]} color={palette.cobalt} lineWidth={2} />
          ))}
          <VectorArrow quantity="field" from={[-0.15, 0.06, 0]} vec={[1, 0, 0]} scale={0.3} label="inside: S → N" />
        </group>
      </group>
      <mesh ref={sample} visible={false}>
        <sphereGeometry args={[1, 32, 20]} />
        <meshBasicMaterial ref={sampleMat} transparent opacity={0.3} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={sampleLabel} visible={false}>
        <Html center>
          <div ref={sampleTxt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
      <instancedMesh ref={nm} args={[undefined, undefined, 200]} frustumCulled={false}>
        <boxGeometry args={[0.1, 0.012, 0.025]} />
        <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={sm} args={[undefined, undefined, 200]} frustumCulled={false}>
        <boxGeometry args={[0.1, 0.012, 0.025]} />
        <meshBasicMaterial color={plate.muted} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

// ---------------------------------------------------------------------------
// One needle in a uniform field
// ---------------------------------------------------------------------------

function NeedleWorld({ live }: { live: MagnetLive }) {
  const needle = useRef<THREE.Group>(null);
  const txt = useRef<HTMLDivElement>(null);
  const lines = useMemo(() => [-0.9, -0.45, 0, 0.45, 0.9].map((z) => [[-1.6, 0, z], [1.6, 0, z]] as [number, number, number][]), []);
  useFrame(() => {
    if (needle.current) needle.current.rotation.y = -live.needle.th;
    if (txt.current) txt.current.textContent = `θ = ${((live.needle.th * 180) / Math.PI).toFixed(0)}°   ·   τ = −mB sin θ`;
  });
  return (
    <>
      {lines.map((pts, i) => (
        <Line key={i} points={pts} color={plate.muted} lineWidth={1} transparent opacity={0.4} />
      ))}
      <VectorArrow quantity="field" from={[-1.5, 0, 1.15]} vec={[1, 0, 0]} scale={0.6} label="B" thickness={1.4} />
      <group ref={needle}>
        <mesh position={[0.3, 0, 0]}>
          <boxGeometry args={[0.6, 0.03, 0.08]} />
          <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
        </mesh>
        <mesh position={[-0.3, 0, 0]}>
          <boxGeometry args={[0.6, 0.03, 0.08]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
        <Label3D position={[0.66, 0.08, 0]} tone="accent">N</Label3D>
        {/* The field pushes the poles sideways: a couple that turns N back towards B (local −z at the N end). */}
        <VectorArrow quantity="force" get={() => ({ from: [0.55, 0.03, 0], vec: [0, 0, -Math.sin(live.needle.th) * 0.5] })} scale={1} />
        <VectorArrow quantity="force" get={() => ({ from: [-0.55, 0.03, 0], vec: [0, 0, Math.sin(live.needle.th) * 0.5] })} scale={1} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.7, 0.72, 64]} />
        <meshBasicMaterial color={plate.muted} transparent opacity={0.5} toneMapped={false} />
      </mesh>
      <group position={[0, 0, -1.2]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

// ---------------------------------------------------------------------------
// The Earth as a magnet
// ---------------------------------------------------------------------------

const RE = 0.75;

function EarthWorld({ live }: { live: MagnetLive }) {
  const dip = useRef<THREE.Group>(null);
  const txt = useRef<HTMLDivElement>(null);
  const loops = useMemo(() => {
    const out: [number, number, number][][] = [];
    for (const L of [1.35, 1.8, 2.5])
      for (const lon of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
        const lmax = Math.acos(Math.sqrt(1 / L));
        const pts: [number, number, number][] = [];
        for (let i = 0; i <= 60; i++) {
          const lam = -lmax + (2 * lmax * i) / 60;
          const r = RE * L * Math.cos(lam) ** 2;
          pts.push([r * Math.cos(lam) * Math.cos(lon), r * Math.sin(lam), r * Math.cos(lam) * Math.sin(lon)]);
        }
        out.push(pts);
      }
    return out;
  }, []);
  const at = () => {
    const l = live.lat;
    return { p: new THREE.Vector3(RE * Math.cos(l), RE * Math.sin(l), 0), north: new THREE.Vector3(-Math.sin(l), Math.cos(l), 0), down: new THREE.Vector3(-Math.cos(l), -Math.sin(l), 0) };
  };
  useFrame(() => {
    const { p, north, down } = at();
    const d = dipAngle(live.lat);
    if (dip.current) {
      const dir = north.clone().multiplyScalar(Math.cos(d)).addScaledVector(down, Math.sin(d)).normalize();
      dip.current.position.copy(p).addScaledVector(down, -0.08);
      dip.current.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    }
    if (txt.current) txt.current.textContent = `latitude λ = ${((live.lat * 180) / Math.PI).toFixed(0)}°   ·   dip δ = ${((d * 180) / Math.PI).toFixed(0)}°   (tan δ = 2 tan λ)`;
  });
  return (
    <>
      <mesh>
        <sphereGeometry args={[RE, 40, 24]} />
        <meshBasicMaterial color={palette.cobalt} transparent opacity={0.35} toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[RE * 1.001, 24, 12]} />
        <meshBasicMaterial color={palette.paper} wireframe transparent opacity={0.08} toneMapped={false} />
      </mesh>
      {loops.map((pts, i) => (
        <Line key={i} points={pts} color={palette.paper} lineWidth={1} transparent opacity={0.45} />
      ))}
      <Line points={[[0, -1.3, 0], [0, 1.3, 0]]} color={plate.muted} lineWidth={1} dashed dashSize={0.05} gapSize={0.05} />
      <Label3D position={[0, 1.42, 0]} tone="muted">geographic north (a magnetic S pole)</Label3D>
      <group ref={dip}>
        <mesh position={[0.12, 0, 0]}>
          <boxGeometry args={[0.24, 0.025, 0.025]} />
          <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
        </mesh>
        <mesh position={[-0.12, 0, 0]}>
          <boxGeometry args={[0.24, 0.025, 0.025]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
      </group>
      <VectorArrow quantity="field" component get={() => { const { p, north } = at(); return { from: [p.x, p.y, p.z + 0.02], vec: [north.x * Math.cos(live.lat), north.y * Math.cos(live.lat), 0] }; }} scale={0.45} label="B_H" />
      <VectorArrow quantity="field" component get={() => { const { p, down } = at(); return { from: [p.x, p.y, p.z + 0.02], vec: [down.x * 2 * Math.sin(live.lat), down.y * 2 * Math.sin(live.lat), 0] }; }} scale={0.45} label="B_V" />
      <group position={[0, -1.35, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

type View = { position: [number, number, number]; target: [number, number, number] };
const VIEW: Record<MagnetMode, View> = {
  magnet: { position: [0.2, 3.1, 2.4], target: [0, 0, 0.1] },
  needle: { position: [0.3, 2.4, 2.0], target: [0, 0, 0] },
  earth: { position: [0.6, 0.5, 3.6], target: [0, 0, 0] },
};

export function MagnetWorldRoot({ mode, live, drive }: { mode: MagnetMode; live: MagnetLive; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return (
    <>
      <CameraGoal {...VIEW[mode]} />
      {mode === "magnet" && <MagnetWorld live={live} />}
      {mode === "needle" && <NeedleWorld live={live} />}
      {mode === "earth" && <EarthWorld live={live} />}
    </>
  );
}

export default function MagnetScene(props: Parameters<typeof MagnetWorldRoot>[0] & { fill?: boolean; className?: string }) {
  const v = VIEW[props.mode];
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      label="A bar magnet on a table with compass needles all around it, each pointing along the field. Field lines run from its north pole to its south pole."
      camera={{ position: v.position, fov: 36 }}
      target={v.target}
    >
      <MagnetWorldRoot {...props} />
    </SceneCanvas>
  );
}
