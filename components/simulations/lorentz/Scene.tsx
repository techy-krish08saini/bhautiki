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
import { MU0, force, launch, loopTorque, parallelForce, period, stepParticle, wireField, type Particle, type ParticleParams } from "./model";

export type LorentzMode = "particle" | "wire" | "field" | "parallel" | "loop";

/** World units per metre for the particle view (1 cm = 0.16). */
const S = 16;
/** The particle is relaunched when it leaves this box, m. */
const BOX = 0.11;
/** Simulated seconds per real second: about 2.5 million times slower than life. */
export const TIME = 4e-7;
const TRAIL = 500;

export type LorentzLive = {
  p: ParticleParams;
  s: Particle;
  /** Wire views: current, A (negative for the second wire reversed) */
  I: number;
  /** Parallel wires: separation in world units */
  d: number;
  /** Ampère loop: fraction of the way round */
  amp: number;
  /** Loop: angle between its normal and B, and its spin */
  loop: { th: number; w: number };
};

export function createLorentzLive(p: ParticleParams): LorentzLive {
  return { p: { ...p }, s: launch(p), I: 5, d: 1.4, amp: 0, loop: { th: 1.4, w: 0 } };
}

/** Advance the particle by `real` seconds of screen time, in small exact steps. */
export function advanceParticle(live: LorentzLive, real: number) {
  const h = period(live.p) / 240;
  let left = real * TIME;
  while (left > 0) {
    const dt = Math.min(h, left);
    stepParticle(live.s, live.p, dt);
    left -= dt;
  }
  if (live.s.pos.some((x) => Math.abs(x) > BOX)) Object.assign(live.s, launch(live.p));
}

/** Keep the particle's direction but set its speed (used to start it from rest). */
export function setSpeed(live: LorentzLive, v: number) {
  const m = Math.hypot(...live.s.vel);
  if (m < 1) Object.assign(live.s, launch({ ...live.p, v: Math.max(v, 1e-6) }));
  else for (let i = 0; i < 3; i++) live.s.vel[i] *= (Math.max(v, 1e-6) * 1e5) / m;
}

/** Uniform field drawn as parallel lines through the region. */
function UniformField({ dir, size = 1.2, label }: { dir: "x" | "y"; size?: number; label: string }) {
  const segs = useMemo(() => {
    const out: [number, number, number][][] = [];
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const a = i * size * 0.4, b = j * size * 0.4;
        out.push(dir === "y" ? [[a, -size, b], [a, size, b]] : [[-size, a, b], [size, a, b]]);
      }
    return out;
  }, [dir, size]);
  return (
    <>
      {segs.map((pts, i) => (
        <Line key={i} points={pts} color={plate.muted} lineWidth={1} transparent opacity={0.28} />
      ))}
      <VectorArrow quantity="field" from={dir === "y" ? [-size * 0.8, -size * 0.35, -size * 0.8] : [-size * 0.35, size * 0.8, -size * 0.8]} vec={dir === "y" ? [0, 1, 0] : [1, 0, 0]} scale={size * 0.7} label={label} thickness={1.4} />
    </>
  );
}

// ---------------------------------------------------------------------------
// A charged particle
// ---------------------------------------------------------------------------

function writeTrail(line: THREE.Line, h: number[]) {
  const a = line.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < h.length; i++) a.array[i] = h[i];
  a.needsUpdate = true;
  line.geometry.setDrawRange(0, h.length / 3);
}

function ParticleWorld({ live, showForce = true }: { live: LorentzLive; showForce?: boolean }) {
  const ball = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const eArrows = useRef<THREE.Group>(null);
  const history = useRef<number[]>([]);
  const lastT = useRef(0);
  const trail = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
    return Object.assign(new THREE.Line(g, new THREE.LineBasicMaterial({ color: palette.paper, transparent: true, opacity: 0.7, toneMapped: false })), { frustumCulled: false });
  }, []);

  useFrame(() => {
    const s = live.s;
    const h = history.current;
    if (s.t < lastT.current) h.length = 0; // relaunched
    lastT.current = s.t;
    h.push(s.pos[0] * S, s.pos[1] * S, s.pos[2] * S);
    if (h.length > TRAIL * 3) h.splice(0, h.length - TRAIL * 3);
    writeTrail(trail, h);
    ball.current?.position.set(s.pos[0] * S, s.pos[1] * S, s.pos[2] * S);
    mat.current?.color.set(live.p.sign > 0 ? palette.vermilion : palette.cobalt);
    if (eArrows.current) eArrows.current.visible = live.p.E > 0.05;
  });

  const at = (): [number, number, number] => [live.s.pos[0] * S, live.s.pos[1] * S, live.s.pos[2] * S];
  return (
    <>
      <UniformField dir="y" label="B" size={1.6} />
      <group ref={eArrows} visible={false}>
        {[-0.6, 0.6].map((x) => (
          <VectorArrow key={x} quantity="field" component from={[x, 1.3, 0.5]} vec={[0, 0, -1]} scale={0.6} label="E" />
        ))}
      </group>
      <primitive object={trail} />
      <mesh ref={ball}>
        <sphereGeometry args={[0.05, 20, 12]} />
        <meshBasicMaterial ref={mat} color={palette.vermilion} toneMapped={false} />
      </mesh>
      <VectorArrow quantity="velocity" label="v" scale={0.3 / 1e5} get={() => ({ from: at(), vec: [...live.s.vel] as [number, number, number] })} />
      <VectorArrow quantity="force" visible={showForce} label="F" scale={0.35 / (1.602e-19 * 1e5 * 0.05)} get={() => ({ from: at(), vec: force(live.s, live.p) })} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Force on a wire in a field
// ---------------------------------------------------------------------------

/** Wire length in the field (m) and field (T) for the wire view. */
const L_WIRE = 0.1, B_WIRE = 0.1;

function WireForceWorld({ live }: { live: LorentzLive }) {
  const wire = useRef<THREE.Group>(null);
  const txt = useRef<HTMLDivElement>(null);
  useFrame(() => {
    // The wire hangs on leads and swings out by an angle set by F vs its weight (exaggerated).
    const F = live.I * L_WIRE * B_WIRE;
    const swing = Math.atan(F / 0.02) * 0.9;
    if (wire.current) wire.current.rotation.x = swing;
    if (txt.current) txt.current.textContent = `I = ${live.I.toFixed(1)} A   ·   F = ILB = ${(F * 1000).toFixed(0)} mN`;
  });
  return (
    <>
      <UniformField dir="y" label="B" size={1} />
      <Line points={[[-1.3, 1.25, 0], [1.3, 1.25, 0]]} color={plate.muted} lineWidth={2} />
      <group ref={wire} position={[0, 1.25, 0]}>
        <Line points={[[-1.1, 0, 0], [-1.1, -1.25, 0], [1.1, -1.25, 0], [1.1, 0, 0]]} color={palette.paper} lineWidth={2.5} />
        <VectorArrow quantity="velocity" from={[-0.35, -1.25, 0]} vec={[1, 0, 0]} scale={0.6} label="I" thickness={0.8} />
        <VectorArrow quantity="force" get={() => ({ from: [0.3, -1.25, 0], vec: [0, 0, live.I * L_WIRE * B_WIRE] })} scale={0.6 / 0.05} label="F" />
      </group>
      <group position={[0, -1.25, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

// ---------------------------------------------------------------------------
// Field round a long straight wire (and Ampère's loop)
// ---------------------------------------------------------------------------

/** World units per cm round the wire. */
const WC = 0.15;
const RINGS = [2, 4, 6];

const circle = (r: number, y = 0, n = 96) =>
  Array.from({ length: n + 1 }, (_, i) => [r * Math.cos((i / n) * Math.PI * 2), y, r * Math.sin((i / n) * Math.PI * 2)] as [number, number, number]);

function WireRings({ x = 0, I, rings = RINGS, labels = true }: { x?: number; I: number; rings?: number[]; labels?: boolean }) {
  const dir = Math.sign(I) || 1;
  return (
    <group position={[x, 0, 0]}>
      <Line points={[[0, -1.3, 0], [0, 1.3, 0]]} color={palette.paper} lineWidth={3} />
      <VectorArrow quantity="velocity" from={[0, dir > 0 ? 0.75 : 1.05, 0]} vec={[0, dir, 0]} scale={0.3} label="I" thickness={0.8} />
      {rings.map((r) => {
        const B = wireField(Math.abs(I), r / 100);
        return (
          <group key={r}>
            <Line points={circle(r * WC)} color={palette.paper} lineWidth={1} transparent opacity={0.55} />
            {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((a) => (
              // B is tangent to the circle, by the right-hand rule round I
              <VectorArrow key={a} quantity="field" from={[r * WC * Math.cos(a), 0, r * WC * Math.sin(a)]} vec={[Math.sin(a) * dir, 0, -Math.cos(a) * dir]} scale={(0.22 * B) / wireField(10, 0.02)} />
            ))}
            {labels && (
              <Label3D position={[r * WC + 0.05, 0.08, 0]} tone="muted" align="left">
                {(B * 1e6).toFixed(0)} µT
              </Label3D>
            )}
          </group>
        );
      })}
    </group>
  );
}

function FieldWorld({ live, ampere }: { live: LorentzLive; ampere: boolean }) {
  const dot = useRef<THREE.Mesh>(null);
  const txt = useRef<HTMLDivElement>(null);
  const r = 4;
  const done = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(130 * 3), 3));
    return Object.assign(new THREE.Line(g, new THREE.LineBasicMaterial({ color: palette.vermilion, toneMapped: false })), { frustumCulled: false });
  }, []);
  useFrame(() => {
    if (!ampere) return;
    const f = Math.min(1, Math.max(0, live.amp));
    const n = Math.max(2, Math.round(f * 128));
    const h: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / 128) * Math.PI * 2;
      h.push(r * WC * Math.cos(a), 0.003, -r * WC * Math.sin(a));
    }
    writeTrail(done, h);
    const a = f * Math.PI * 2;
    dot.current?.position.set(r * WC * Math.cos(a), 0, -r * WC * Math.sin(a));
    if (txt.current) {
      const sum = wireField(live.I, r / 100) * 2 * Math.PI * (r / 100) * f;
      txt.current.textContent = `∮B·dl = ${(sum * 1e6).toFixed(2)} µT·m   (μ₀I = ${(MU0 * live.I * 1e6).toFixed(2)} µT·m)`;
    }
  });
  return (
    <>
      <WireRings I={live.I} />
      {ampere && (
        <>
          <primitive object={done} />
          <mesh ref={dot}>
            <sphereGeometry args={[0.04, 12, 8]} />
            <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
          </mesh>
          <group position={[0, -0.75, 0]}>
            <Html center>
              <div ref={txt} className="num whitespace-nowrap text-[11px] text-vermilion" />
            </Html>
          </group>
        </>
      )}
      <Label3D position={[0, 1.45, 0]} tone="muted">
        I = {live.I.toFixed(0)} A · B = μ₀I / 2πr
      </Label3D>
    </>
  );
}

// ---------------------------------------------------------------------------
// Two parallel wires
// ---------------------------------------------------------------------------

/** World units per cm between the wires. */
const WD = 0.1;

function ParallelWorld({ live, opposite }: { live: LorentzLive; opposite: boolean }) {
  const a = useRef<THREE.Group>(null);
  const b = useRef<THREE.Group>(null);
  const txt = useRef<HTMLDivElement>(null);
  const I2 = opposite ? -live.I : live.I;
  useFrame(() => {
    a.current?.position.set(-live.d / 2, 0, 0);
    b.current?.position.set(live.d / 2, 0, 0);
    const F = parallelForce(live.I, I2, live.d / WD / 100);
    if (txt.current) txt.current.textContent = `d = ${(live.d / WD).toFixed(1)} cm   ·   F/L = μ₀I₁I₂/2πd = ${(Math.abs(F) * 1e6).toFixed(0)} µN/m, ${F > 0 ? "attract" : "repel"}`;
  });
  const pull = (side: number) => () => {
    const F = parallelForce(live.I, I2, live.d / WD / 100);
    // Attraction pulls each wire towards the other (side = −1 left wire, +1 right)
    return { from: [side * (live.d / 2), 0.35, 0] as [number, number, number], vec: [-side * F, 0, 0] as [number, number, number] };
  };
  return (
    <>
      <group ref={a}>
        <WireRings I={live.I} rings={[2, 4]} labels={false} />
      </group>
      <group ref={b}>
        <WireRings I={I2} rings={[2, 4]} labels={false} />
      </group>
      <VectorArrow quantity="force" get={pull(-1)} scale={0.45 / 5e-4} label="F" />
      <VectorArrow quantity="force" get={pull(1)} scale={0.45 / 5e-4} label="F" />
      <group position={[0, -1.5, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

// ---------------------------------------------------------------------------
// A current loop in a field
// ---------------------------------------------------------------------------

const LOOP = { w: 1.0, h: 0.8, N: 50, I: 1, A: 0.01, B: 0.2 };

function LoopWorld({ live }: { live: LorentzLive }) {
  const loop = useRef<THREE.Group>(null);
  const txt = useRef<HTMLDivElement>(null);
  const edge = (): [number, number, number][] => [[-LOOP.w / 2, -LOOP.h / 2, 0], [LOOP.w / 2, -LOOP.h / 2, 0], [LOOP.w / 2, LOOP.h / 2, 0], [-LOOP.w / 2, LOOP.h / 2, 0], [-LOOP.w / 2, -LOOP.h / 2, 0]];
  useFrame(() => {
    // The loop's normal starts along z; rotating by α about y gives a normal at φ = π/2 − α to B (along x).
    if (loop.current) loop.current.rotation.y = Math.PI / 2 - live.loop.th;
    if (txt.current) {
      const tau = loopTorque(LOOP.N, LOOP.I, LOOP.A, LOOP.B, live.loop.th);
      txt.current.textContent = `θ = ${((live.loop.th * 180) / Math.PI).toFixed(0)}°   ·   τ = NIAB sin θ = ${(tau * 1000).toFixed(0)} mN·m`;
    }
  });
  // Sides along y carry current ±y; F = I L × B with B along x is along ∓z, a couple.
  const side = (s: number) => () => {
    const al = Math.PI / 2 - live.loop.th;
    const x = (s * LOOP.w) / 2;
    return { from: [x * Math.cos(al), 0, -x * Math.sin(al)] as [number, number, number], vec: [0, 0, -s] as [number, number, number] };
  };
  return (
    <>
      <UniformField dir="x" label="B" />
      <group ref={loop}>
        <Line points={edge()} color={palette.vermilion} lineWidth={3} />
        <VectorArrow quantity="velocity" from={[LOOP.w / 2, -0.2, 0]} vec={[0, 1, 0]} scale={0.35} label="I" thickness={0.8} />
      </group>
      <Line points={[[0, -0.8, 0], [0, 0.8, 0]]} color={plate.muted} lineWidth={1} dashed dashSize={0.05} gapSize={0.05} />
      <VectorArrow quantity="force" get={side(1)} scale={0.4} label="F" />
      <VectorArrow quantity="force" get={side(-1)} scale={0.4} label="F" />
      <group position={[0, -1.05, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

type View = { position: [number, number, number]; target: [number, number, number] };
const VIEW: Record<LorentzMode, View> = {
  particle: { position: [2.1, 1.3, 2.8], target: [0, 0.1, 0] },
  wire: { position: [2.6, 1.2, 3.0], target: [0, 0.1, 0] },
  field: { position: [1.6, 1.9, 2.6], target: [0, 0, 0] },
  parallel: { position: [0.6, 2.0, 3.0], target: [0, -0.1, 0] },
  loop: { position: [1.4, 1.5, 2.9], target: [0, 0, 0] },
};

export function LorentzWorld({ mode, live, ampere = false, opposite = false, showForce = true, drive }: { mode: LorentzMode; live: LorentzLive; ampere?: boolean; opposite?: boolean; showForce?: boolean; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return (
    <>
      <CameraGoal {...VIEW[mode]} />
      {mode === "particle" && <ParticleWorld live={live} showForce={showForce} />}
      {mode === "wire" && <WireForceWorld live={live} />}
      {mode === "field" && <FieldWorld live={live} ampere={ampere} />}
      {mode === "parallel" && <ParallelWorld live={live} opposite={opposite} />}
      {mode === "loop" && <LoopWorld live={live} />}
    </>
  );
}

export default function LorentzScene(props: Parameters<typeof LorentzWorld>[0] & { fill?: boolean; className?: string }) {
  const v = VIEW[props.mode];
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      label="Magnetic fields and moving charges: a charged particle bending in a field, the field round a wire, and the forces between currents."
      camera={{ position: v.position, fov: 36 }}
      target={v.target}
    >
      <LorentzWorld {...props} />
    </SceneCanvas>
  );
}

