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
import { energy, trajectory, transition } from "./model";

export type BohrMode = "rutherford" | "spiral" | "orbits" | "ladder" | "both";

export type BohrLive = {
  /** Upper and lower level of the jump shown */
  nu: number;
  nl: number;
  /** Show the whole series ending on this level (0: just the one jump) */
  series: number;
  /** Orbit shown in the orbits view */
  n: number;
  t: number;
};

export const createBohrLive = (): BohrLive => ({ nu: 3, nl: 2, series: 0, n: 1, t: 0 });

/** A jump every 2.4 s: the electron sits up, drops at 1.2 s, the photon flies off. */
export const CYCLE = 2.4;

function geo(n: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return g;
}
// Rewritten every frame: never culled on a stale bounding sphere.
const dynLine = (n: number, color: string, opacity = 1) =>
  Object.assign(new THREE.Line(geo(n), new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false })), { frustumCulled: false });

function finish(l: THREE.Line, count: number, color?: string, visible = true) {
  (l.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  l.geometry.setDrawRange(0, count);
  if (color) (l.material as THREE.LineBasicMaterial).color.set(color);
  l.visible = visible;
}

const circle = (r: number, cx = 0, cy = 0, n = 96) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos((i / n) * Math.PI * 2), cy + r * Math.sin((i / n) * Math.PI * 2), 0] as [number, number, number]);

// ---------------------------------------------------------------------------
// Rutherford
// ---------------------------------------------------------------------------

const B_LIST = [-4, -2, -1, -0.5, -0.25, -0.1, 0.03, 0.1, 0.25, 0.5, 1, 2, 4];
const RS = 0.105; // world units per d₀

function RutherfordWorld({ live }: { live: BohrLive }) {
  const dots = useRef<THREE.InstancedMesh>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const paths = useMemo(() => B_LIST.map((b) => trajectory(b).pts.map(([x, y]) => [x * RS, y * RS, 0] as [number, number, number])), []);
  useFrame(() => {
    const m = dots.current;
    if (!m) return;
    paths.forEach((p, i) => {
      const u = (live.t * 0.25 + i * 0.137) % 1.25;
      const k = Math.min(p.length - 1, Math.floor(u * p.length));
      obj.position.set(...p[k]);
      obj.scale.setScalar(u < 1 ? 1 : 0.001);
      obj.updateMatrix();
      m.setMatrixAt(i, obj.matrix);
    });
    m.count = paths.length;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      {paths.map((p, i) => (
        <Line key={i} points={p} color={palette.paper} lineWidth={1} transparent opacity={0.25} />
      ))}
      <mesh>
        <sphereGeometry args={[0.05, 16, 10]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </mesh>
      <instancedMesh ref={dots} args={[undefined, undefined, B_LIST.length]} frustumCulled={false}>
        <sphereGeometry args={[0.035, 10, 6]} />
        <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
      </instancedMesh>
      <Label3D position={[0, -0.2, 0]} tone="second">gold nucleus</Label3D>
      <Label3D position={[-1.9, 0.62, 0]} tone="accent">alpha particles</Label3D>
      <Label3D position={[0, -1.3, 0]} tone="muted">most pass almost straight; a head-on few come back (paths computed from Coulomb repulsion)</Label3D>
    </>
  );
}

// ---------------------------------------------------------------------------
// The classical problem: a radiating electron spirals in
// ---------------------------------------------------------------------------

const SPIRAL_T = 4, R0 = 1.1, TRAIL = 400;

function SpiralWorld({ live }: { live: BohrLive }) {
  const e = useRef<THREE.Mesh>(null);
  const waves = useRef<(THREE.Mesh | null)[]>([]);
  const trail = useMemo(() => dynLine(TRAIL, palette.cobalt, 0.6), []);
  useFrame(() => {
    const u = (live.t % (SPIRAL_T + 0.8)) / SPIRAL_T;
    const a = trail.geometry.attributes.position as THREE.BufferAttribute;
    // r³ = r₀³(1 − t/T): the angle advances faster as the orbit shrinks (ω ∝ r^−3/2)
    let th = 0, k = 0;
    const steps = Math.min(TRAIL, Math.floor(Math.min(1, u) * TRAIL));
    for (let i = 0; i < steps; i++) {
      const s = i / TRAIL;
      const r = R0 * Math.cbrt(Math.max(0.0005, 1 - s));
      th += 0.012 * Math.pow(R0 / r, 1.5);
      a.setXYZ(k++, r * Math.cos(th), r * Math.sin(th), 0);
    }
    finish(trail, k);
    if (k > 0) e.current?.position.set(a.getX(k - 1), a.getY(k - 1), 0);
    e.current?.scale.setScalar(u < 1 ? 1 : 0.001);
    waves.current.forEach((w, i) => {
      if (!w) return;
      const f = (live.t * 0.6 + i / 3) % 1;
      w.scale.setScalar(0.3 + f * 1.6);
      (w.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - f);
    });
  });
  return (
    <>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            waves.current[i] = m;
          }}
        >
          <ringGeometry args={[0.98, 1, 64]} />
          <meshBasicMaterial color={palette.vermilion} transparent opacity={0.3} toneMapped={false} />
        </mesh>
      ))}
      <mesh>
        <sphereGeometry args={[0.06, 16, 10]} />
        <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
      </mesh>
      <primitive object={trail} />
      <mesh ref={e}>
        <sphereGeometry args={[0.045, 12, 8]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </mesh>
      <Label3D position={[0, -1.35, 0]} tone="muted">an orbiting charge radiates, loses energy and spirals in: in about 10⁻¹¹ s</Label3D>
    </>
  );
}

// ---------------------------------------------------------------------------
// Bohr orbits, the energy ladder, and both together
// ---------------------------------------------------------------------------

/** Orbit radius as drawn: true r ∝ n² for the orbits view; squeezed when shown beside the ladder. */
const rVis = (n: number, squeezed: boolean) => (squeezed ? 0.12 + 0.13 * n : 0.09 * n * n);
const LADDER_X: [number, number] = [-1.7, 0.1];
const yOf = (E: number) => -1.15 + (2.25 * (E + 13.6)) / 13.6;

function Orbits({ live, squeezed, x0 = 0 }: { live: BohrLive; squeezed: boolean; x0?: number }) {
  const e = useRef<THREE.Mesh>(null);
  const wave = useMemo(() => dynLine(241, palette.vermilion), []);
  const photon = useMemo(() => dynLine(120, palette.paper), []);
  const maxN = squeezed ? 7 : 4;
  useFrame(() => {
    const t = live.t;
    let n: number, r: number;
    if (squeezed) {
      // jump cycle: up at nu, drop to nl at half time
      const u = (t % CYCLE) / CYCLE;
      const drop = Math.min(1, Math.max(0, (u - 0.5) / 0.08));
      r = rVis(live.nu, true) + (rVis(live.nl, true) - rVis(live.nu, true)) * drop;
      n = u < 0.5 ? live.nu : live.nl;
      // the photon leaves after the drop
      const a = photon.geometry.attributes.position as THREE.BufferAttribute;
      const tr = transition(live.nu, live.nl);
      const fl = (u - 0.55) / 0.45;
      if (fl > 0) {
        const lamVis = 0.05 + 0.15 * Math.min(1, Math.log10(tr.lambda / 90) / 1.4);
        for (let i = 0; i < 120; i++) {
          const s = i / 119;
          a.setXYZ(i, x0 + r + 0.1 + fl * 1.2 + s * 0.5, 0.06 * Math.sin((2 * Math.PI * s * 0.5) / lamVis), 0);
        }
      }
      finish(photon, 120, wavelengthColor(tr.lambda), fl > 0);
    } else {
      n = live.n;
      r = rVis(n, false);
      // de Broglie standing wave: n wavelengths fit round the orbit
      const a = wave.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i <= 240; i++) {
        const th = (i / 240) * Math.PI * 2;
        const rr = r + 0.05 * Math.sin(n * th) * Math.cos(t * 4);
        a.setXYZ(i, x0 + rr * Math.cos(th), rr * Math.sin(th), 0);
      }
      finish(wave, 241);
    }
    const w = 2.2 / Math.pow(n, 1.5);
    e.current?.position.set(x0 + r * Math.cos(t * w), r * Math.sin(t * w), 0);
  });
  return (
    <group>
      {Array.from({ length: maxN }, (_, i) => i + 1).map((k) => (
        <group key={k}>
          <Line points={circle(rVis(k, squeezed), x0)} color={plate.muted} lineWidth={1} transparent opacity={0.45} />
          {(!squeezed || k <= 4 || k === maxN) && (
            <Label3D position={[x0 + rVis(k, squeezed) * 0.72, -rVis(k, squeezed) * 0.72, 0]} tone="muted" align="left">
              {`n = ${k}`}
            </Label3D>
          )}
        </group>
      ))}
      <mesh position={[x0, 0, 0]}>
        <sphereGeometry args={[0.05, 16, 10]} />
        <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
      </mesh>
      <mesh ref={e}>
        <sphereGeometry args={[0.04, 12, 8]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </mesh>
      {!squeezed && <primitive object={wave} />}
      {squeezed && <primitive object={photon} />}
      <Label3D position={[x0, -(squeezed ? rVis(7, true) : rVis(4, false)) - 0.14, 0]} tone="muted">
        {squeezed ? "orbits (not to scale)" : "radii grow as n²; a whole number of electron wavelengths fits round each"}
      </Label3D>
    </group>
  );
}

export type Levels = { nu: number; nl: number; series: number };

function Ladder({ live, levels, x0 = 0 }: { live: BohrLive; levels: Levels; x0?: number }) {
  const dot = useRef<THREE.Mesh>(null);
  const txt = useRef<HTMLDivElement>(null);
  // Drawn from props (render-time); the moving parts below read `live` each frame.
  const jumps = levels.series > 0 ? Array.from({ length: 6 }, (_, i) => [levels.series + 1 + i, levels.series] as const) : [[levels.nu, levels.nl] as const];
  const [xa, xb] = [LADDER_X[0] + x0, LADDER_X[1] + x0];
  useFrame(() => {
    const u = (live.t % CYCLE) / CYCLE;
    const drop = Math.min(1, Math.max(0, (u - 0.5) / 0.08));
    const y = yOf(energy(live.nu)) + (yOf(energy(live.nl)) - yOf(energy(live.nu))) * drop;
    dot.current?.position.set(xb - 0.25, y, 0.01);
    if (dot.current) dot.current.visible = live.series === 0;
    if (txt.current) {
      const tr = transition(live.series ? live.series + 1 : live.nu, live.series || live.nl);
      txt.current.textContent = live.series
        ? `${tr.series} series: every jump ending on n = ${live.series} (${tr.band})`
        : `n = ${live.nu} → ${live.nl}: ΔE = ${tr.dE.toFixed(2)} eV, λ = ${tr.lambda.toFixed(0)} nm (${tr.series}, ${tr.band})`;
    }
  });
  return (
    <group>
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <group key={n}>
          <Line points={[[xa, yOf(energy(n)), 0], [xb, yOf(energy(n)), 0]]} color={n === levels.nu || n === levels.nl || n === levels.series ? palette.paper : plate.muted} lineWidth={n === levels.nl || n === levels.series ? 2 : 1} />
          {n <= 4 && (
            <Label3D position={[xa - 0.05, yOf(energy(n)), 0]} tone="muted" align="right">
              {`n = ${n}  ${energy(n).toFixed(2)} eV`}
            </Label3D>
          )}
        </group>
      ))}
      <Line points={[[xa, yOf(0), 0], [xb, yOf(0), 0]]} color={plate.muted} lineWidth={1} dashed dashSize={0.04} gapSize={0.04} />
      <Label3D position={[xa - 0.05, yOf(0), 0]} tone="muted" align="right">{"n = ∞  0 eV"}</Label3D>
      {jumps.map(([a, b], i) => {
        const tr = transition(a, b);
        const x = xa + 0.25 + i * 0.22, y0 = yOf(energy(a)), y1 = yOf(energy(b));
        const col = wavelengthColor(tr.lambda);
        return (
          <group key={`${a}-${b}`}>
            <Line points={[[x, y0, 0.01], [x, y1, 0.01]]} color={col} lineWidth={2.5} />
            <Line points={[[x - 0.04, y1 + 0.07, 0.01], [x, y1, 0.01], [x + 0.04, y1 + 0.07, 0.01]]} color={col} lineWidth={2.5} />
          </group>
        );
      })}
      <mesh ref={dot}>
        <sphereGeometry args={[0.04, 12, 8]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </mesh>
      <group position={[(xa + xb) / 2 + 0.5, -1.45, 0]}>
        <Html center>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-plate-fg" />
        </Html>
      </group>
    </group>
  );
}

const VIEW: Record<BohrMode, { position: [number, number, number]; target: [number, number, number] }> = {
  rutherford: { position: [0, 0.2, 4.4], target: [0, -0.1, 0] },
  spiral: { position: [0, 0.2, 4.0], target: [0, -0.1, 0] },
  orbits: { position: [0, 0, 4.2], target: [0, -0.1, 0] },
  ladder: { position: [-0.5, 0, 4.6], target: [-0.5, -0.1, 0] },
  both: { position: [-0.35, 0, 5.9], target: [-0.35, -0.1, 0] },
};

export function BohrWorld({ mode, live, levels, drive }: { mode: BohrMode; live: BohrLive; levels: Levels; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return (
    <>
      <CameraGoal {...VIEW[mode]} />
      {mode === "rutherford" && <RutherfordWorld live={live} />}
      {mode === "spiral" && <SpiralWorld live={live} />}
      {mode === "orbits" && <Orbits live={live} squeezed={false} />}
      {mode === "ladder" && <Ladder live={live} levels={levels} x0={0.3} />}
      {mode === "both" && (
        <>
          <Ladder live={live} levels={levels} x0={-0.2} />
          <Orbits live={live} squeezed x0={1.45} />
        </>
      )}
    </>
  );
}

export default function BohrScene(props: Parameters<typeof BohrWorld>[0] & { fill?: boolean; className?: string }) {
  const v = VIEW[props.mode];
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      orbit={false}
      label="The atom: alpha particles scattering from a nucleus, Bohr's orbits, and the energy levels of hydrogen with the jumps that give its spectral lines."
      camera={{ position: v.position, fov: 36 }}
      target={v.target}
    >
      <BohrWorld {...props} />
    </SceneCanvas>
  );
}
