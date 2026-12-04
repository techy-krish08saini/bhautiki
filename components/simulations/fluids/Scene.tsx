"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { VectorArrow } from "@/components/scenes/VectorArrow";
import { Label3D } from "@/components/scenes/Label3D";
import { FitView } from "@/components/scenes/FitView";
import { G, RHO, effluxSpeed, fallTime, jetAt, jetRange, pipe, type PipeParams, type TankParams } from "./model";

const W = 0.45; // world units per metre
const DROPS = 28;

export type FluidMode = "tank" | "pipe";
export type Clock = { t: number };

function Jet({ p, h, clock }: { p: TankParams; h: number; clock: Clock }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const y0 = p.S + p.H - h;
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const T = fallTime(p, h);
    for (let k = 0; k < DROPS; k++) {
      const t = (clock.t + (k / DROPS) * T) % T; // each drop follows the same parabola
      const d = jetAt(h, t);
      obj.position.set(d.x * W, (y0 + d.y) * W, 0);
      obj.updateMatrix();
      m.setMatrixAt(k, obj.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  const R = jetRange(p, h);
  return (
    <group>
      <instancedMesh ref={ref} args={[undefined, undefined, DROPS]} frustumCulled={false}>
        <sphereGeometry args={[0.035, 8, 6]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </instancedMesh>
      <Label3D position={[R * W, -0.18, 0]} tone="second">
        x = {R.toFixed(2)} m
      </Label3D>
      <Label3D position={[0.55, y0 * W + 0.12, 0]} tone="muted" align="left">
        v = {effluxSpeed(h).toFixed(1)} m/s
      </Label3D>
    </group>
  );
}

function Tank({ p, clock, jets, arrows }: { p: TankParams; clock: Clock; jets: boolean; arrows: boolean }) {
  const top = p.S + p.H;
  const depths = useMemo(() => Array.from({ length: Math.max(2, Math.round(p.H / 0.5)) }, (_, i) => ((i + 0.5) * p.H) / Math.max(2, Math.round(p.H / 0.5))), [p.H]);
  return (
    <group>
      <Line points={[[-2 * W, 0, 0], [9 * W, 0, 0]]} color={plate.muted} lineWidth={1} />
      {p.S > 0 && (
        <mesh position={[-0.5 * W, (p.S / 2) * W, 0]}>
          <boxGeometry args={[0.9 * W, p.S * W, 0.4]} />
          <meshBasicMaterial color={plate.faint} toneMapped={false} />
        </mesh>
      )}
      {/* water */}
      <mesh position={[-0.5 * W, (p.S + p.H / 2) * W, 0]}>
        <boxGeometry args={[1 * W, p.H * W, 0.5]} />
        <meshBasicMaterial color={palette.cobalt} transparent opacity={0.35} depthWrite={false} toneMapped={false} />
      </mesh>
      <Line points={[[-1 * W, (top + 0.4) * W, 0], [-1 * W, p.S * W, 0], [0, p.S * W, 0], [0, (top + 0.4) * W, 0]]} color={palette.paper} lineWidth={1.5} />
      <Line points={[[-1 * W, top * W, 0], [0, top * W, 0]]} color={palette.cobalt} lineWidth={1} />
      {arrows &&
        depths.map((h) => (
          <VectorArrow key={h} quantity="force" scale={0.06 / 1e4} from={[-0.92 * W, (top - h) * W, 0]} vec={[-(RHO * G * h), 0, 0]} />
        ))}
      {arrows && (
        <Label3D position={[-1 * W - 0.5, (top - p.H / 2) * W, 0]} tone="accent" align="right">
          ρgh grows with depth
        </Label3D>
      )}
      {jets &&
        [p.h1, p.h2].map((h, i) => (
          <group key={i} position={[0, 0, 0]}>
            <mesh position={[0, (top - h) * W, 0]}>
              <torusGeometry args={[0.03, 0.01, 6, 16]} />
              <meshBasicMaterial color={palette.paper} toneMapped={false} />
            </mesh>
            <Jet p={p} h={h} clock={clock} />
          </group>
        ))}
    </group>
  );
}

function Pipe({ p, clock }: { p: PipeParams; clock: Clock }) {
  const r1 = 0.34, r2 = r1 / Math.sqrt(p.ratio); // A ∝ r² so A₁/A₂ = ratio
  const radius = (x: number) => {
    const u = Math.min(1, Math.max(0, (Math.abs(x) - 0.5) / 0.6));
    const s = u * u * (3 - 2 * u);
    return r2 + (r1 - r2) * s; // narrow in the middle (|x| < 0.5)
  };
  const outline = useMemo(() => Array.from({ length: 121 }, (_, i) => {
    const x = -3 + (6 * i) / 120;
    return x;
  }), []);
  const dots = useRef<THREE.InstancedMesh>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const r = pipe(p);
  // Travel-time table: a tracer moves at v(x) = v₁ A₁ / A(x), so dt = dx / v(x).
  const table = useMemo(() => {
    const xs: number[] = [-3];
    const ts: number[] = [0];
    for (let i = 1; i <= 300; i++) {
      const x = -3 + (6 * i) / 300;
      const v = 0.35 * p.v1 * (r1 * r1) / radius(x) ** 2; // world units per second
      xs.push(x);
      ts.push(ts[i - 1] + 0.02 / v);
    }
    return { xs, ts, total: ts[ts.length - 1] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.v1, p.ratio]);
  const xAt = (t: number) => {
    const { xs, ts } = table;
    let lo = 0, hi = ts.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (ts[mid] < t) lo = mid;
      else hi = mid;
    }
    const f = (t - ts[lo]) / (ts[hi] - ts[lo] || 1);
    return xs[lo] + (xs[hi] - xs[lo]) * f;
  };
  useFrame(() => {
    const m = dots.current;
    if (!m) return;
    let k = 0;
    for (const lane of [-0.6, 0, 0.6]) {
      for (let i = 0; i < 14; i++) {
        const t = (clock.t + (i / 14) * table.total + lane * 0.37) % table.total;
        const x = xAt(t);
        obj.position.set(x, lane * radius(x), 0);
        obj.updateMatrix();
        m.setMatrixAt(k++, obj.matrix);
      }
    }
    m.instanceMatrix.needsUpdate = true;
  });
  const hScale = 0.18; // world units per metre of water column
  return (
    <group>
      <Line points={outline.map((x) => [x, radius(x), 0] as [number, number, number])} color={palette.paper} lineWidth={1.5} />
      <Line points={outline.map((x) => [x, -radius(x), 0] as [number, number, number])} color={palette.paper} lineWidth={1.5} />
      <instancedMesh ref={dots} args={[undefined, undefined, 42]} frustumCulled={false}>
        <sphereGeometry args={[0.025, 8, 6]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </instancedMesh>
      {[
        { x: -2.2, h: r.h1, rad: r1, label: `v₁ = ${p.v1.toFixed(1)} m/s` },
        { x: 0, h: r.h2, rad: r2, label: `v₂ = ${r.v2.toFixed(1)} m/s` },
      ].map((t) => (
        <group key={t.x} position={[t.x, 0, 0]}>
          <Line points={[[-0.06, t.rad, 0], [-0.06, t.rad + 2.2, 0]]} color={plate.muted} lineWidth={1} />
          <Line points={[[0.06, t.rad, 0], [0.06, t.rad + 2.2, 0]]} color={plate.muted} lineWidth={1} />
          <mesh position={[0, t.rad + (Math.max(0, t.h) * hScale) / 2, 0]}>
            <boxGeometry args={[0.1, Math.max(0.001, t.h * hScale), 0.05]} />
            <meshBasicMaterial color={palette.cobalt} transparent opacity={0.6} toneMapped={false} />
          </mesh>
          <Label3D position={[0, -0.6, 0]} tone="second">
            {t.label}
          </Label3D>
        </group>
      ))}
      <Label3D position={[-1.1, 2.75, 0]} tone="muted">
        where the flow is faster,
      </Label3D>
      <Label3D position={[-1.1, 2.55, 0]} tone="muted">
        the pressure is lower: the water stands lower
      </Label3D>
    </group>
  );
}

export function FluidsWorld({
  mode,
  tank,
  pipeP,
  clock,
  jets = true,
  arrows = true,
  drive,
}: {
  mode: FluidMode;
  tank: TankParams;
  pipeP: PipeParams;
  clock: Clock;
  jets?: boolean;
  arrows?: boolean;
  drive?: (dt: number) => void;
}) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const reach = Math.max(jetRange(tank, tank.h1), jetRange(tank, tank.h2), 2);
  return mode === "tank" ? (
    <>
      <FitView box={{ min: [(arrows ? -5.4 : -2.4) * W, -0.3, 0], max: [(reach + 0.8) * W, (tank.S + tank.H + 0.6) * W, 0] }} />
      <Tank p={tank} clock={clock} jets={jets} arrows={arrows} />
    </>
  ) : (
    <>
      <FitView box={{ min: [-3.1, -0.8, 0], max: [3.1, 2.8, 0] }} />
      <Pipe p={pipeP} clock={clock} />
    </>
  );
}

export default function FluidsScene(props: Parameters<typeof FluidsWorld>[0] & { fill?: boolean; className?: string }) {
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      label={props.mode === "tank" ? "A tank of water with holes in its side. Jets of water fly out further from deeper holes." : "Water flowing through a pipe that narrows. It speeds up in the narrow part, where the pressure is lower."}
      camera={{ position: [1, 1, 7], fov: 36 }}
      target={[1, 1, 0]}
    >
      <FluidsWorld {...props} />
    </SceneCanvas>
  );
}
