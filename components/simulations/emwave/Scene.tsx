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
import { bandOf, formatLength, wavelengthColor } from "@/lib/physics/light";
import { BANDS, LOG_MAX, LOG_MIN, spectrumPosition, wavelength } from "./model";

export type EmMode = "wave" | "capacitor";

export type EmLive = {
  /** Frequency, Hz */
  f: number;
  /** How much of B to draw, 0–1 (to show E making B) */
  bAmount: number;
  /** Phase, in wavelengths travelled */
  phase: number;
  /** Capacitor: charge as a fraction of full, 0–1 */
  q: number;
};

export const createEmLive = (f = 5.5e14): EmLive => ({ f, bAmount: 1, phase: 0, q: 0 });

const X0 = -2.1, X1 = 2.1, N = 160, STEMS = 42, AMP = 0.55;
const STRIP_Y = -1.35, STRIP_X = 2.2;

/** The drawn wavelength grows with the real one on a log scale (the real range spans 15 powers of ten). */
export const visualLambda = (f: number) => 0.3 + 1.7 * spectrumPosition(wavelength(f));

function geo(n: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return g;
}
// Rewritten every frame, so never culled on a stale bounding sphere.
const makeCurve = (color: string) => Object.assign(new THREE.Line(geo(N), new THREE.LineBasicMaterial({ color, toneMapped: false })), { frustumCulled: false });
const makeStems = (color: string) => Object.assign(new THREE.LineSegments(geo(STEMS * 2), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.45, toneMapped: false })), { frustumCulled: false });

/** Write the E (y) or B (z) curve, and the stems from the axis to it. */
function writeWave(curve: THREE.Line, stems: THREE.LineSegments, axis: 1 | 2, amp: number, lam: number, phase: number) {
  const a = curve.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < N; i++) {
    const x = X0 + ((X1 - X0) * i) / (N - 1);
    const v = amp * Math.sin(2 * Math.PI * (x / lam - phase));
    a.setXYZ(i, x, axis === 1 ? v : 0, axis === 2 ? v : 0);
  }
  a.needsUpdate = true;
  curve.geometry.setDrawRange(0, N);
  const s = stems.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < STEMS; i++) {
    const x = X0 + ((X1 - X0) * i) / (STEMS - 1);
    const v = amp * Math.sin(2 * Math.PI * (x / lam - phase));
    s.setXYZ(i * 2, x, 0, 0);
    s.setXYZ(i * 2 + 1, x, axis === 1 ? v : 0, axis === 2 ? v : 0);
  }
  s.needsUpdate = true;
  stems.geometry.setDrawRange(0, STEMS * 2);
  curve.visible = stems.visible = amp > 0.005;
}

/** Strip position for a wavelength: radio on the left, gamma rays on the right. */
const stripX = (lambda: number) => STRIP_X - 2 * STRIP_X * Math.min(1, Math.max(0, spectrumPosition(lambda)));

function Spectrum({ live }: { live: EmLive }) {
  const marker = useRef<THREE.Group>(null);
  const txt = useRef<HTMLDivElement>(null);
  const rainbow = useMemo(() => {
    const out: { x: number; w: number; color: string }[] = [];
    for (let nm = 380; nm < 750; nm += 10) {
      const x0 = stripX(nm * 1e-9), x1 = stripX((nm + 10) * 1e-9);
      out.push({ x: (x0 + x1) / 2, w: Math.abs(x1 - x0) + 0.002, color: wavelengthColor(nm + 5) });
    }
    return out;
  }, []);
  useFrame(() => {
    const lam = wavelength(live.f);
    marker.current?.position.set(stripX(lam), STRIP_Y, 0);
    if (txt.current) txt.current.textContent = `f = ${live.f.toExponential(2)} Hz   ·   λ = ${formatLength(lam)}   ·   ${bandOf(lam)}`;
  });
  return (
    <>
      <mesh position={[0, STRIP_Y, -0.01]}>
        <planeGeometry args={[STRIP_X * 2, 0.16]} />
        <meshBasicMaterial color={plate.faint} toneMapped={false} />
      </mesh>
      {rainbow.map((r, i) => (
        <mesh key={i} position={[r.x, STRIP_Y, 0]}>
          <planeGeometry args={[r.w, 0.16]} />
          <meshBasicMaterial color={r.color} toneMapped={false} />
        </mesh>
      ))}
      {BANDS.slice(0, -1).map((b) => (
        <Line key={b.name} points={[[stripX(b.to), STRIP_Y - 0.08, 0.01], [stripX(b.to), STRIP_Y + 0.08, 0.01]]} color={plate.muted} lineWidth={1} />
      ))}
      {BANDS.map((b, i) => {
        const lo = Math.max(b.from, 10 ** LOG_MIN), hi = Math.min(b.to, 10 ** LOG_MAX);
        const x = (stripX(lo) + stripX(hi)) / 2;
        return (
          <Label3D key={b.name} position={[x, STRIP_Y + (i % 2 ? -0.2 : 0.2), 0]} tone="muted">
            {b.name === "visible light" ? "visible" : b.name}
          </Label3D>
        );
      })}
      <group ref={marker}>
        <Line points={[[0, -0.14, 0.02], [0, 0.14, 0.02]]} color={palette.vermilion} lineWidth={3} />
      </group>
      <group position={[0, STRIP_Y - 0.45, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

function WaveWorld({ live }: { live: EmLive }) {
  const { eCurve, eStems, bCurve, bStems } = useMemo(
    () => ({ eCurve: makeCurve(palette.paper), eStems: makeStems(palette.paper), bCurve: makeCurve(palette.cobalt), bStems: makeStems(palette.cobalt) }),
    [],
  );
  useFrame(() => {
    const lam = visualLambda(live.f);
    writeWave(eCurve, eStems, 1, AMP, lam, live.phase);
    writeWave(bCurve, bStems, 2, AMP * live.bAmount, lam, live.phase);
  });
  return (
    <>
      <Line points={[[X0 - 0.1, 0, 0], [X1 + 0.2, 0, 0]]} color={plate.muted} lineWidth={1} />
      <VectorArrow quantity="velocity" from={[X1 + 0.05, 0, 0]} vec={[1, 0, 0]} scale={0.35} label="c" />
      <primitive object={eStems} />
      <primitive object={eCurve} />
      <primitive object={bStems} />
      <primitive object={bCurve} />
      <Label3D position={[X0 - 0.05, AMP + 0.12, 0]} tone="fg">E</Label3D>
      <Label3D position={[X0 - 0.05, 0.05, AMP + 0.12]} tone="second">B</Label3D>
      <Label3D position={[0, 1.05, 0]} tone="muted">wavelength drawn on a log scale: the real range is too vast to draw</Label3D>
      <Spectrum live={live} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Displacement current in a charging capacitor
// ---------------------------------------------------------------------------

const ring = (x: number, r: number) => Array.from({ length: 65 }, (_, i) => [x, r * Math.cos((i / 64) * Math.PI * 2), r * Math.sin((i / 64) * Math.PI * 2)] as [number, number, number]);

function CapacitorWorld({ live }: { live: EmLive }) {
  return (
    <>
      <Line points={[[-2.1, 0, 0], [-0.25, 0, 0]]} color={palette.paper} lineWidth={2.5} />
      <Line points={[[0.25, 0, 0], [2.1, 0, 0]]} color={palette.paper} lineWidth={2.5} />
      {[-0.25, 0.25].map((x) => (
        <mesh key={x} position={[x, 0, 0]}>
          <boxGeometry args={[0.04, 1.1, 1.1]} />
          <meshBasicMaterial color={x < 0 ? palette.vermilion : palette.cobalt} transparent opacity={0.35} toneMapped={false} />
        </mesh>
      ))}
      <VectorArrow quantity="velocity" from={[-1.6, 0.08, 0]} vec={[1, 0, 0]} scale={0.45} label="I" thickness={0.9} />
      <VectorArrow quantity="velocity" from={[1.1, 0.08, 0]} vec={[1, 0, 0]} scale={0.45} label="I" thickness={0.9} />
      {/* The growing field between the plates */}
      {[-0.3, 0, 0.3].map((y) =>
        [-0.3, 0.3].map((z) => <VectorArrow key={`${y}${z}`} quantity="field" get={() => ({ from: [-0.22, y, z], vec: [0.44 * live.q, 0, 0] })} scale={1} />),
      )}
      {/* The same magnetic field circles the wire and the gap */}
      {[-1.25, 0, 1.25].map((x) => (
        <group key={x}>
          <Line points={ring(x, 0.7)} color={palette.cobalt} lineWidth={1.5} transparent opacity={0.85} />
          <VectorArrow quantity="field" from={[x, 0.7, 0]} vec={[0, 0, -1]} scale={0.22} />
          <VectorArrow quantity="field" from={[x, -0.7, 0]} vec={[0, 0, 1]} scale={0.22} />
        </group>
      ))}
      <Label3D position={[0, 0.92, 0]} tone="second">B here too: no charge crosses the gap, but E is changing</Label3D>
      <Label3D position={[-1.25, -0.92, 0]} tone="muted">conduction current I</Label3D>
      <Label3D position={[0, -0.92, 0]} tone="fg">displacement current ε₀ dΦ_E/dt = I</Label3D>
    </>
  );
}

const VIEW: Record<EmMode, { position: [number, number, number]; target: [number, number, number] }> = {
  wave: { position: [1.0, 0.65, 5.0], target: [0, -0.3, 0] },
  capacitor: { position: [1.6, 1.2, 3.8], target: [0, 0, 0] },
};

export function EmWorld({ mode, live, drive }: { mode: EmMode; live: EmLive; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return (
    <>
      <CameraGoal {...VIEW[mode]} />
      {mode === "wave" ? <WaveWorld live={live} /> : <CapacitorWorld live={live} />}
    </>
  );
}

export default function EmScene(props: Parameters<typeof EmWorld>[0] & { fill?: boolean; className?: string }) {
  const v = VIEW[props.mode];
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      label={
        props.mode === "wave"
          ? "An electromagnetic wave: the electric field oscillates up and down, the magnetic field side to side, both at right angles to the direction of travel. Below, the spectrum with the current wavelength marked."
          : "A capacitor charging. Magnetic field circles the wires and also the gap between the plates, where the electric field is changing."
      }
      camera={{ position: v.position, fov: 36 }}
      target={v.target}
    >
      <EmWorld {...props} />
    </SceneCanvas>
  );
}
