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
import { firstMinimum, fringeWidth, intensity, malus, refract, type SlitParams } from "./model";

export type YoungMode = "huygens" | "slits" | "polar";
export type SlitMode = "two" | "one" | "incoherent";

export type YoungLive = {
  p: SlitParams;
  slits: SlitMode;
  /** Wave phase, in periods */
  phase: number;
  /** Huygens: show the glass block */
  glass: boolean;
  /** Polaroid angle, rad */
  theta: number;
};

export const createYoungLive = (p: SlitParams): YoungLive => ({ p: { ...p }, slits: "two", phase: 0, glass: false, theta: 0 });

function geo(n: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return g;
}
// Rewritten every frame, so never culled on a stale bounding sphere.
const segs = (n: number, color: string, opacity = 1) =>
  Object.assign(new THREE.LineSegments(geo(n), new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false })), { frustumCulled: false });
const curve = (n: number, color: string) => Object.assign(new THREE.Line(geo(n), new THREE.LineBasicMaterial({ color, toneMapped: false })), { frustumCulled: false });

function finish(obj: THREE.LineSegments | THREE.Line, count: number, color?: string) {
  const a = obj.geometry.attributes.position as THREE.BufferAttribute;
  a.needsUpdate = true;
  obj.geometry.setDrawRange(0, count);
  if (color) (obj.material as THREE.LineBasicMaterial).color.set(color);
}

/** Clip the infinite line {p : p·n = s} to a rectangle; returns the two end points or null. */
function clipLine(nx: number, ny: number, s: number, x0: number, x1: number, y0: number, y1: number): [number, number, number, number] | null {
  const pts: [number, number][] = [];
  if (Math.abs(ny) > 1e-9) for (const x of [x0, x1]) { const y = (s - nx * x) / ny; if (y >= y0 - 1e-9 && y <= y1 + 1e-9) pts.push([x, y]); }
  if (Math.abs(nx) > 1e-9) for (const y of [y0, y1]) { const x = (s - ny * y) / nx; if (x >= x0 - 1e-9 && x <= x1 + 1e-9) pts.push([x, y]); }
  if (pts.length < 2) return null;
  return [pts[0][0], pts[0][1], pts[pts.length - 1][0], pts[pts.length - 1][1]];
}

// ---------------------------------------------------------------------------
// Huygens: wavefronts, wavelets, refraction
// ---------------------------------------------------------------------------

const HX = 2.1, HY = 1.2, N_GLASS = 1.5;

function writeFronts(lines: THREE.LineSegments, live: YoungLive, lam: number) {
  const a = lines.geometry.attributes.position as THREE.BufferAttribute;
  let k = 0;
  const add = (c: [number, number, number, number] | null) => {
    if (!c) return;
    a.setXYZ(k++, c[0], c[1], 0);
    a.setXYZ(k++, c[2], c[3], 0);
  };
  const u = live.phase % 1;
  if (!live.glass) {
    for (let m = -1; m < 14; m++) {
      const x = -HX + (m + u) * lam;
      if (x <= HX) add([x, -HY, x, HY]);
    }
  } else {
    // Incident at 35° to the normal (x); in glass the fronts turn, by Snell's law.
    const t1 = (35 * Math.PI) / 180, t2 = refract(t1, N_GLASS);
    const l2 = lam / N_GLASS;
    for (let m = -20; m < 20; m++) {
      add(clipLine(Math.cos(t1), Math.sin(t1), (m + u) * lam, -HX, 0, -HY, HY));
      add(clipLine(Math.cos(t2), Math.sin(t2), (m + u) * l2, 0, HX, -HY, HY));
    }
  }
  finish(lines, k);
}

function writeWavelets(lines: THREE.LineSegments, live: YoungLive, lam: number) {
  const a = lines.geometry.attributes.position as THREE.BufferAttribute;
  let k = 0;
  if (!live.glass) {
    // Wavelets from points on one front; the new front touches them all.
    const u = live.phase % 1, r = u * lam, x0 = -0.6;
    for (let j = 0; j < 7; j++) {
      const y = -0.9 + j * 0.3;
      for (let i = 0; i < 24; i++) {
        const t0 = -Math.PI / 2 + (i / 24) * Math.PI, t1 = -Math.PI / 2 + ((i + 1) / 24) * Math.PI;
        a.setXYZ(k++, x0 + r * Math.cos(t0), y + r * Math.sin(t0), 0.01);
        a.setXYZ(k++, x0 + r * Math.cos(t1), y + r * Math.sin(t1), 0.01);
      }
    }
  }
  finish(lines, k);
}

function HuygensWorld({ live }: { live: YoungLive }) {
  const glass = useRef<THREE.Mesh>(null);
  const { fronts, wavelets } = useMemo(() => ({ fronts: segs(200, palette.paper, 0.75), wavelets: segs(7 * 48, palette.vermilion, 0.8) }), []);
  useFrame(() => {
    writeFronts(fronts, live, 0.36);
    writeWavelets(wavelets, live, 0.36);
    if (glass.current) glass.current.visible = live.glass;
  });
  return (
    <>
      <mesh ref={glass} position={[HX / 2, 0, -0.01]}>
        <planeGeometry args={[HX, HY * 2]} />
        <meshBasicMaterial color={palette.cobalt} transparent opacity={0.22} toneMapped={false} />
      </mesh>
      <primitive object={fronts} />
      <primitive object={wavelets} />
      <Label3D position={[-1.1, HY + 0.15, 0]} tone="muted">{"air"}</Label3D>
      <Label3D position={[1.05, HY + 0.15, 0]} tone="second">{"glass (n = 1.5): wavelets slower, fronts closer"}</Label3D>
    </>
  );
}

// ---------------------------------------------------------------------------
// Young's slits
// ---------------------------------------------------------------------------

const BARRIER = -1.0, SCREEN = 1.9, SCREEN_H = 1.3, Y_MAX = 8; // mm shown either side of the centre
const ROWS = 900, ARCS = 26, ARC_SEG = 36;
/** Drawn slit separation grows with the real one (0.1–1 mm). */
const slitGap = (d: number) => 0.18 + d * 0.55;

function writeScreen(mesh: THREE.Mesh, graph: THREE.Line, live: YoungLive) {
  const col = new THREE.Color(wavelengthColor(live.p.lambda));
  const c = mesh.geometry.attributes.color as THREE.BufferAttribute;
  const g = graph.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= ROWS; i++) {
    const yw = SCREEN_H - (2 * SCREEN_H * i) / ROWS; // PlaneGeometry rows run top to bottom
    const I = intensity(live.p, (yw / SCREEN_H) * Y_MAX, live.slits) / 4;
    for (let j = 0; j < 2; j++) c.setXYZ(i * 2 + j, col.r * Math.min(1, I), col.g * Math.min(1, I), col.b * Math.min(1, I));
    g.setXYZ(i, SCREEN + 0.08 + 0.6 * I, yw, 0);
  }
  c.needsUpdate = true;
  finish(graph, ROWS + 1, col.getStyle());
}

function writeArcs(lines: THREE.LineSegments, live: YoungLive) {
  const a = lines.geometry.attributes.position as THREE.BufferAttribute;
  const lam = 0.09 + 0.14 * ((live.p.lambda - 380) / 370);
  const half = slitGap(live.p.d) / 2;
  let k = 0;
  const arc = (cy: number, r: number) => {
    for (let i = 0; i < ARC_SEG; i++) {
      const t0 = -Math.PI / 2 + (i / ARC_SEG) * Math.PI, t1 = -Math.PI / 2 + ((i + 1) / ARC_SEG) * Math.PI;
      a.setXYZ(k++, BARRIER + r * Math.cos(t0), cy + r * Math.sin(t0), 0);
      a.setXYZ(k++, BARRIER + r * Math.cos(t1), cy + r * Math.sin(t1), 0);
    }
  };
  const u = live.phase % 1;
  const slits = live.slits === "one" ? [half] : [half, -half];
  slits.forEach((cy, si) => {
    // Incoherent sources keep no fixed phase: the second one is shifted at random.
    const shift = live.slits === "incoherent" && si === 1 ? (Math.sin(live.phase * 7.3) + 1) / 2 : 0;
    for (let m = 0; m < ARCS; m++) {
      const r = (m + ((u + shift) % 1)) * lam;
      if (r > 0.02 && r < SCREEN - BARRIER) arc(cy, r);
    }
  });
  // plane waves arriving from the left
  for (let m = 0; m < 12; m++) {
    const x = -2.3 + ((m + u) % 12) * lam;
    if (x < BARRIER) {
      a.setXYZ(k++, x, -0.75, 0);
      a.setXYZ(k++, x, 0.75, 0);
    }
  }
  finish(lines, k, wavelengthColor(live.p.lambda));
}

function SlitsWorld({ live }: { live: YoungLive }) {
  const screen = useRef<THREE.Mesh>(null);
  const top = useRef<THREE.Mesh>(null);
  const mid = useRef<THREE.Mesh>(null);
  const bot = useRef<THREE.Mesh>(null);
  const txt = useRef<HTMLDivElement>(null);
  const { arcs, graph, screenGeo } = useMemo(() => {
    const sg = new THREE.PlaneGeometry(0.05, SCREEN_H * 2, 1, ROWS);
    sg.setAttribute("color", new THREE.BufferAttribute(new Float32Array((ROWS + 1) * 2 * 3), 3));
    return { arcs: segs(2 * ARCS * ARC_SEG * 2 + 24, palette.paper, 0.35), graph: curve(ROWS + 1, palette.paper), screenGeo: sg };
  }, []);

  useFrame(() => {
    writeArcs(arcs, live);
    if (screen.current) writeScreen(screen.current, graph, live);
    // Barrier with two openings (or one, the other covered)
    const half = slitGap(live.p.d) / 2, gap = 0.05;
    const place = (m: THREE.Mesh | null, y0: number, y1: number) => {
      if (!m) return;
      m.position.set(BARRIER, (y0 + y1) / 2, 0);
      m.scale.set(1, Math.max(0.001, y1 - y0), 1);
    };
    place(top.current, half + gap / 2, 1.0);
    place(mid.current, live.slits === "one" ? -half - gap / 2 : -half + gap / 2, half - gap / 2);
    place(bot.current, -1.0, -half - gap / 2);
    if (txt.current) {
      const p = live.p;
      txt.current.textContent =
        live.slits === "one"
          ? `one slit: central band ±${firstMinimum(p).toFixed(1)} mm (= λD/a)`
          : live.slits === "incoherent"
            ? `independent sources: no steady fringes`
            : `λ = ${p.lambda.toFixed(0)} nm · d = ${p.d.toFixed(2)} mm · D = ${p.D.toFixed(2)} m   →   β = λD/d = ${fringeWidth(p).toFixed(2)} mm`;
    }
  });

  return (
    <>
      <mesh position={[-2.35, 0, 0]}>
        <sphereGeometry args={[0.07, 16, 10]} />
        <meshBasicMaterial color={palette.paper} toneMapped={false} />
      </mesh>
      <mesh ref={top}>
        <boxGeometry args={[0.04, 1, 0.08]} />
        <meshBasicMaterial color={plate.muted} toneMapped={false} />
      </mesh>
      <mesh ref={mid}>
        <boxGeometry args={[0.04, 1, 0.08]} />
        <meshBasicMaterial color={plate.muted} toneMapped={false} />
      </mesh>
      <mesh ref={bot}>
        <boxGeometry args={[0.04, 1, 0.08]} />
        <meshBasicMaterial color={plate.muted} toneMapped={false} />
      </mesh>
      <primitive object={arcs} />
      <mesh ref={screen} geometry={screenGeo} position={[SCREEN, 0, 0]}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      <primitive object={graph} />
      <Label3D position={[SCREEN + 0.05, SCREEN_H + 0.12, 0]} tone="muted">screen (±8 mm)</Label3D>
      <Label3D position={[BARRIER, 1.12, 0]} tone="muted">slits</Label3D>
      <group position={[0, -1.5, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

// ---------------------------------------------------------------------------
// Polarisation
// ---------------------------------------------------------------------------

const P1 = -0.7, P2 = 0.8;

function writePolar(lines: THREE.LineSegments, live: YoungLive) {
  const a = lines.geometry.attributes.position as THREE.BufferAttribute;
  let k = 0;
  const t = live.phase;
  // Unpolarised: field directions that change at random from moment to moment
  for (let i = 0; i < 10; i++) {
    const x = -2.2 + i * 0.15;
    const ang = Math.sin(i * 12.9898 + Math.floor(t * 6) * 78.233) * 43758.5453;
    const dir = (ang - Math.floor(ang)) * Math.PI * 2;
    const m = 0.45 * Math.sin(2 * Math.PI * (x / 0.6 - t));
    a.setXYZ(k++, x, 0, 0);
    a.setXYZ(k++, x, m * Math.cos(dir), m * Math.sin(dir));
  }
  // After the first polaroid: vertical only, half the intensity
  for (let i = 0; i < 10; i++) {
    const x = P1 + 0.1 + i * 0.14;
    const m = 0.45 * Math.SQRT1_2 * Math.sin(2 * Math.PI * (x / 0.6 - t));
    a.setXYZ(k++, x, 0, 0);
    a.setXYZ(k++, x, m, 0);
  }
  // After the second: along its axis, amplitude × cos θ
  const amp = 0.45 * Math.SQRT1_2 * Math.cos(live.theta);
  for (let i = 0; i < 10; i++) {
    const x = P2 + 0.1 + i * 0.14;
    const m = amp * Math.sin(2 * Math.PI * (x / 0.6 - t));
    a.setXYZ(k++, x, 0, 0);
    a.setXYZ(k++, x, m * Math.cos(live.theta), m * Math.sin(live.theta));
  }
  finish(lines, k);
}

function Polaroid({ x, axisRef }: { x: number; axisRef?: React.RefObject<THREE.Group | null> }) {
  return (
    <group position={[x, 0, 0]}>
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.1, 1.1]} />
        <meshBasicMaterial color={plate.muted} transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={axisRef}>
        {[-0.4, -0.2, 0, 0.2, 0.4].map((z) => (
          <Line key={z} points={[[0, -0.5, z], [0, 0.5, z]]} color={palette.paper} lineWidth={1} transparent opacity={0.5} />
        ))}
      </group>
    </group>
  );
}

function PolarWorld({ live }: { live: YoungLive }) {
  const axis2 = useRef<THREE.Group>(null);
  const txt = useRef<HTMLDivElement>(null);
  const lines = useMemo(() => segs(60, palette.paper), []);
  useFrame(() => {
    writePolar(lines, live);
    axis2.current?.rotation.set(live.theta, 0, 0);
    if (txt.current) txt.current.textContent = `θ = ${((live.theta * 180) / Math.PI).toFixed(0)}°   ·   I = I₁ cos²θ = ${(malus(1, live.theta) * 100).toFixed(0)}% of I₁`;
  });
  return (
    <>
      <Line points={[[-2.3, 0, 0], [2.3, 0, 0]]} color={plate.muted} lineWidth={1} />
      <primitive object={lines} />
      <Polaroid x={P1} />
      <Polaroid x={P2} axisRef={axis2} />
      <Label3D position={[-1.6, 0.75, 0]} tone="muted">unpolarised light</Label3D>
      <Label3D position={[P1, 0.75, 0]} tone="muted">polaroid 1</Label3D>
      <Label3D position={[P2, 0.75, 0]} tone="muted">polaroid 2</Label3D>
      <group position={[0, -0.95, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </>
  );
}

const VIEW: Record<YoungMode, { position: [number, number, number]; target: [number, number, number] }> = {
  huygens: { position: [0, 0, 4.4], target: [0, 0, 0] },
  slits: { position: [0.3, 0.5, 4.6], target: [0, -0.1, 0] },
  polar: { position: [1.2, 1.3, 3.6], target: [0, 0, 0] },
};

export function YoungWorld({ mode, live, drive }: { mode: YoungMode; live: YoungLive; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return (
    <>
      <CameraGoal {...VIEW[mode]} />
      {mode === "huygens" && <HuygensWorld live={live} />}
      {mode === "slits" && <SlitsWorld live={live} />}
      {mode === "polar" && <PolarWorld live={live} />}
    </>
  );
}

export default function YoungScene(props: Parameters<typeof YoungWorld>[0] & { fill?: boolean; className?: string }) {
  const v = VIEW[props.mode];
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      label="Waves of light: wavefronts and wavelets, two slits sending overlapping waves to a screen with bright and dark fringes, and light passing through polaroids."
      camera={{ position: v.position, fov: 36 }}
      target={v.target}
    >
      <YoungWorld {...props} />
    </SceneCanvas>
  );
}
