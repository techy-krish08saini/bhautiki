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
import { analyse, secondaryVoltage, type LcrParams } from "./model";

export type LcrMode = "phasor" | "transformer";

export type LcrLive = {
  p: LcrParams;
  /** Phase ωt shown on screen (advances slowly: the real frequency is far too fast to watch) */
  theta: number;
  /** Current drawn at full radius, A peak */
  Iref: number;
  showI: boolean;
  rms: boolean;
  /** Transformer */
  Np: number;
  Ns: number;
  Vp: number;
};

export function createLcrLive(p: LcrParams): LcrLive {
  return { p: { ...p }, theta: 0, Iref: (p.V * Math.SQRT2) / p.R, showI: true, rms: false, Np: 1000, Ns: 500, Vp: 230 };
}

/** One cycle on screen every 2 s. */
export const SCREEN_OMEGA = Math.PI;

const C: [number, number, number] = [-1.3, 0, 0];
const RAD = 0.8;
/** Wave area: x from 0 to WAVE, one cycle every CYCLE. */
const WAVE = 2.4, CYCLE = 1.2, PTS = 160;

function makeLine(color: string, opacity = 1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PTS * 3), 3));
  // Rewritten every frame: never culled on a stale bounding sphere.
  return Object.assign(new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false })), { frustumCulled: false });
}

function writeWave(line: THREE.Line, amp: number, phase: number, visible = true) {
  line.visible = visible;
  const a = line.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < PTS; i++) {
    const x = (i / (PTS - 1)) * WAVE;
    a.setXYZ(i, x, amp * Math.sin(phase - (2 * Math.PI * x) / CYCLE), 0);
  }
  a.needsUpdate = true;
}

function writeSegs(segs: THREE.LineSegments, pts: number[], visible = true) {
  segs.visible = visible;
  const a = segs.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pts.length; i++) a.array[i] = pts[i];
  a.needsUpdate = true;
  segs.geometry.setDrawRange(0, pts.length / 3);
}

/** Scale that keeps the longest voltage phasor inside the circle. */
function voltScale(live: LcrLive) {
  const a = analyse(live.p);
  return RAD / Math.max(a.V0, a.I0 * a.XL, a.I0 * a.XC, a.I0 * live.p.R);
}

function PhasorWorld({ live }: { live: LcrLive }) {
  const txt = useRef<HTMLDivElement>(null);
  const rmsGroup = useRef<THREE.Group>(null);
  const { vLine, iLine, proj, rmsLines } = useMemo(() => {
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
    const rg = new THREE.BufferGeometry();
    rg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
    return {
      vLine: makeLine(palette.paper),
      iLine: makeLine(palette.cobalt),
      proj: Object.assign(new THREE.LineSegments(pg, new THREE.LineDashedMaterial({ color: plate.muted, dashSize: 0.04, gapSize: 0.04, toneMapped: false })), { frustumCulled: false }),
      rmsLines: Object.assign(new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: palette.vermilion, transparent: true, opacity: 0.7, toneMapped: false })), { frustumCulled: false }),
    };
  }, []);

  useFrame(() => {
    const a = analyse(live.p);
    const sv = voltScale(live), si = RAD / live.Iref;
    const th = live.theta;
    writeWave(vLine, a.V0 * sv, th);
    writeWave(iLine, Math.min(1.2, a.I0 * si), th - a.phi, live.showI);
    // Dashed projections: the vertical part of each phasor is the value right now
    const vy = a.V0 * sv * Math.sin(th), iy = Math.min(1.2, a.I0 * si) * Math.sin(th - a.phi);
    writeSegs(proj, [C[0] + a.V0 * sv * Math.cos(th), vy, 0, 0, vy, 0, ...(live.showI ? [C[0] + Math.min(1.2, a.I0 * si) * Math.cos(th - a.phi), iy, 0, 0, iy, 0] : [])]);
    proj.computeLineDistances();
    const r = (a.V0 * sv) / Math.SQRT2;
    writeSegs(rmsLines, [0, r, 0, WAVE, r, 0, 0, -r, 0, WAVE, -r, 0], live.rms);
    if (rmsGroup.current) {
      rmsGroup.current.visible = live.rms;
      rmsGroup.current.position.set(WAVE + 0.05, r, 0);
    }
    if (txt.current) {
      const deg = (a.phi * 180) / Math.PI;
      txt.current.textContent =
        `f = ${live.p.f.toFixed(0)} Hz   ·   X_L = ${a.XL.toFixed(1)} Ω   ·   X_C = ${a.XC.toFixed(1)} Ω   ·   Z = ${a.Z.toFixed(1)} Ω\n` +
        `I_rms = ${(a.Irms * 1000).toFixed(0)} mA   ·   ${Math.abs(deg) < 0.5 ? "in step" : deg > 0 ? `I lags by ${deg.toFixed(0)}°` : `I leads by ${(-deg).toFixed(0)}°`}`;
    }
  });

  const tip = (amp: () => number, ang: () => number) => () => ({ from: C, vec: [amp() * Math.cos(ang()), amp() * Math.sin(ang()), 0] as [number, number, number] });
  const A = () => analyse(live.p);
  const si = () => RAD / live.Iref;
  const iAng = () => live.theta - A().phi;
  const circle = useMemo(() => Array.from({ length: 97 }, (_, i) => [C[0] + RAD * Math.cos((i / 96) * Math.PI * 2), RAD * Math.sin((i / 96) * Math.PI * 2), 0] as [number, number, number]), []);

  return (
    <>
      <Line points={circle} color={plate.muted} lineWidth={1} transparent opacity={0.4} />
      <Line points={[[0, 0, 0], [WAVE + 0.1, 0, 0]]} color={plate.muted} lineWidth={1} />
      <Line points={[[0, -1, 0], [0, 1, 0]]} color={plate.muted} lineWidth={1} transparent opacity={0.4} />
      <primitive object={vLine} />
      <primitive object={iLine} />
      <primitive object={proj} />
      <primitive object={rmsLines} />
      <group ref={rmsGroup} visible={false}>
        <Label3D tone="accent" align="left">V_rms = V₀/√2</Label3D>
      </group>
      <VectorArrow quantity="field" thickness={1.6} label="V" get={tip(() => A().V0 * voltScale(live), () => live.theta)} />
      <VectorArrow quantity="velocity" label="I" get={() => (live.showI ? tip(() => Math.min(1.2, A().I0 * si()), iAng)() : null)} />
      <VectorArrow quantity="field" component label="V_R" get={() => (live.showI && live.p.R > 0.5 ? tip(() => A().I0 * live.p.R * voltScale(live), iAng)() : null)} />
      <VectorArrow quantity="force" component label="V_L" get={() => (live.showI && live.p.useL ? tip(() => A().I0 * A().XL * voltScale(live), () => iAng() + Math.PI / 2)() : null)} />
      <VectorArrow quantity="force" component label="V_C" get={() => (live.showI && live.p.useC ? tip(() => A().I0 * A().XC * voltScale(live), () => iAng() - Math.PI / 2)() : null)} />
      <Label3D position={[WAVE * 0.5, 1.15, 0]} tone="muted">
        white: voltage · blue: current
      </Label3D>
      <group position={[0, -1.35, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-pre text-center text-[11px] leading-5 text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

// ---------------------------------------------------------------------------
// Transformer
// ---------------------------------------------------------------------------

const MAX_TURNS = 24;

function writeCoil(line: THREE.Line, x: number, turns: number) {
  const a = line.geometry.attributes.position as THREE.BufferAttribute;
  const n = Math.max(2, Math.round(turns * 20));
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), t = u * turns * Math.PI * 2;
    a.setXYZ(i, x + 0.16 * Math.cos(t), -0.5 + u, 0.16 * Math.sin(t));
  }
  a.needsUpdate = true;
  line.geometry.setDrawRange(0, n);
}

function TransformerWorld({ live }: { live: LcrLive }) {
  const txt = useRef<HTMLDivElement>(null);
  const { prim, sec, wp, ws } = useMemo(() => {
    const coil = (color: string) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_TURNS * 20 * 3), 3));
      return Object.assign(new THREE.Line(g, new THREE.LineBasicMaterial({ color, toneMapped: false })), { frustumCulled: false });
    };
    return { prim: coil(palette.vermilion), sec: coil(palette.cobalt), wp: makeLine(palette.vermilion), ws: makeLine(palette.cobalt) };
  }, []);
  useFrame(() => {
    const Vs = secondaryVoltage(live.Vp, live.Np, live.Ns);
    writeCoil(prim, -0.7, live.Np / 100);
    writeCoil(sec, 0.7, Math.min(MAX_TURNS, live.Ns / 100));
    writeWave(wp, 0.3, live.theta);
    writeWave(ws, Math.min(0.9, (0.3 * Vs) / live.Vp), live.theta);
    if (txt.current) txt.current.textContent = `N_p = ${live.Np}, N_s = ${live.Ns.toFixed(0)}   ·   V_s = V_p N_s/N_p = ${live.Vp} × ${(live.Ns / live.Np).toFixed(2)} = ${Vs.toFixed(0)} V`;
  });
  const limb = (x: number, y: number, w: number, h: number) => (
    <mesh position={[x, y, 0]}>
      <boxGeometry args={[w, h, 0.18]} />
      <meshBasicMaterial color={plate.muted} transparent opacity={0.35} toneMapped={false} />
    </mesh>
  );
  return (
    <>
      {limb(-0.7, 0, 0.18, 1.5)}
      {limb(0.7, 0, 0.18, 1.5)}
      {limb(0, 0.66, 1.58, 0.18)}
      {limb(0, -0.66, 1.58, 0.18)}
      <primitive object={prim} />
      <primitive object={sec} />
      <group position={[-2.9, 0, 0]} scale={[0.5, 1, 1]}>
        <primitive object={wp} />
      </group>
      <group position={[1.25, 0, 0]} scale={[0.5, 1, 1]}>
        <primitive object={ws} />
      </group>
      <Label3D position={[-2.3, 1.0, 0]} tone="accent">primary: {live.Vp} V</Label3D>
      <Label3D position={[1.85, 1.0, 0]} tone="second">secondary</Label3D>
      <Label3D position={[0, 0.95, 0]} tone="muted">iron core</Label3D>
      <group position={[0, -1.15, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

const VIEW: Record<LcrMode, { position: [number, number, number]; target: [number, number, number] }> = {
  phasor: { position: [0.1, 0.1, 5.4], target: [0, -0.1, 0] },
  transformer: { position: [0.2, 0.8, 4.6], target: [-0.4, 0, 0] },
};

export function LcrWorld({ mode, live, drive }: { mode: LcrMode; live: LcrLive; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return (
    <>
      <CameraGoal {...VIEW[mode]} />
      {mode === "phasor" ? <PhasorWorld live={live} /> : <TransformerWorld live={live} />}
    </>
  );
}

export default function LcrScene(props: Parameters<typeof LcrWorld>[0] & { fill?: boolean; className?: string }) {
  const v = VIEW[props.mode];
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      orbit={false}
      label={
        props.mode === "phasor"
          ? "Rotating arrows (phasors) for the voltage and current, with their sine waves traced out beside them."
          : "A transformer: two coils on one iron core. The secondary voltage follows the ratio of turns."
      }
      camera={{ position: v.position, fov: 36 }}
      target={v.target}
    >
      <LcrWorld {...props} />
    </SceneCanvas>
  );
}
