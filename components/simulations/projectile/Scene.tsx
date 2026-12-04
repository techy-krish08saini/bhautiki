"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { VectorArrow } from "@/components/scenes/VectorArrow";
import { Axes } from "@/components/scenes/Axes";
import { Label3D } from "@/components/scenes/Label3D";
import { FitView } from "@/components/scenes/FitView";
import { G, maxHeight, pathY, range, timeToTop, type ProjectileParams, type ProjectileState } from "./model";

/** World units per metre. 100 m of range fits the plate. */
export const S = 0.1;
const TRAIL = 160;

export type ProjectileLayers = {
  velocity: boolean;
  components: boolean;
  acceleration: boolean;
  path: boolean;
  compare: boolean;
};

const pathPoints = (p: ProjectileParams, n = 90): [number, number, number][] => {
  const R = range(p);
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = (R * i) / n;
    return [x * S, Math.max(0, pathY(p, x)) * S, 0];
  });
};

function Cannon({ p }: { p: ProjectileParams }) {
  const th = (p.theta * Math.PI) / 180;
  return (
    <group position={[0, p.h * S, 0]}>
      {p.h > 0 && (
        <mesh position={[-0.12, (-p.h * S) / 2, 0]}>
          <boxGeometry args={[0.24, p.h * S, 0.5]} />
          <meshBasicMaterial color={plate.rule} toneMapped={false} />
        </mesh>
      )}
      <mesh position={[-0.05, 0.06, 0]}>
        <boxGeometry args={[0.3, 0.12, 0.34]} />
        <meshBasicMaterial color={plate.faint} toneMapped={false} />
      </mesh>
      <group rotation={[0, 0, th]}>
        <mesh position={[0.22, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.07, 0.085, 0.5, 20]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
      </group>
      {/* angle arc */}
      <Line
        points={Array.from({ length: 25 }, (_, i) => {
          const a = (th * i) / 24;
          return [0.7 * Math.cos(a), 0.7 * Math.sin(a), 0] as [number, number, number];
        })}
        color={plate.muted}
        lineWidth={1}
      />
      <Label3D position={[0.85 * Math.cos(th / 2), 0.85 * Math.sin(th / 2), 0]} tone="muted">
        θ = {p.theta.toFixed(0)}°
      </Label3D>
    </group>
  );
}

function Trail({ p, live }: { p: ProjectileParams; live: ProjectileState }) {
  const line = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((TRAIL + 1) * 3), 3));
    // Points are rewritten every frame, so the bounding sphere three.js computed once is stale: never cull.
    return Object.assign(new THREE.Line(g, new THREE.LineBasicMaterial({ color: palette.paper, toneMapped: false })), { frustumCulled: false });
  }, []);
  const ref = useRef<THREE.Line>(null);
  const pRef = useRef(p);
  useEffect(() => {
    pRef.current = p;
  });
  useFrame(() => {
    const l = ref.current;
    if (!l) return;
    // Trail = the exact positions from t = 0 to now.
    const pos = l.geometry.attributes.position as THREE.BufferAttribute;
    const pp = pRef.current;
    const ux = pp.u * Math.cos((pp.theta * Math.PI) / 180);
    const uy = pp.u * Math.sin((pp.theta * Math.PI) / 180);
    for (let i = 0; i <= TRAIL; i++) {
      const t = (live.t * i) / TRAIL;
      pos.setXYZ(i, ux * t * S, Math.max(0, pp.h + uy * t - 0.5 * G * t * t) * S, 0);
    }
    pos.needsUpdate = true;
    l.geometry.computeBoundingSphere();
  });
  return <primitive ref={ref} object={line} />;
}

function Ball({ live }: { live: ProjectileState }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => ref.current?.position.set(live.x * S, live.y * S, 0));
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.09, 24, 12]} />
      <meshBasicMaterial color={palette.paper} toneMapped={false} />
    </mesh>
  );
}

export function ProjectileWorld({
  p,
  live,
  layers,
  drive,
}: {
  p: ProjectileParams;
  live: ProjectileState;
  layers: ProjectileLayers;
  drive?: (dt: number) => void;
}) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const R = range(p);
  const H = maxHeight(p);
  const xTop = p.u * Math.cos((p.theta * Math.PI) / 180) * timeToTop(p);
  const path = useMemo(() => pathPoints(p), [p]);
  const ghost = useMemo(() => pathPoints({ ...p, theta: 90 - p.theta }), [p]);
  const at = (): [number, number, number] => [live.x * S, live.y * S, 0];
  // Axes grow with the throw; ticks every 5 m for short throws, 10 m for long ones.
  const xMax = Math.max(20, Math.ceil((R * 1.1) / 10) * 10);
  const yMax = Math.max(10, Math.ceil((Math.max(H, p.h) * 1.15) / 5) * 5);
  const tick = xMax > 50 ? 10 : 5;

  return (
    <>
      <FitView box={{ min: [-0.6, -0.4, 0], max: [xMax * S + 0.4, yMax * S + 0.3, 0] }} />
      <Axes
        x={{ name: "x", unit: "m", range: [0, xMax], tick, labelEvery: 2 }}
        y={{ name: "y", unit: "m", range: [0, yMax], tick: 5, labelEvery: yMax > 25 ? 2 : 1 }}
        scale={S}
      />
      {/* ground */}
      <Line points={[[-1, 0, 0], [xMax * S + 0.5, 0, 0]]} color={plate.muted} lineWidth={1} />
      <Cannon p={p} />
      {layers.path && <Line points={path} color={plate.muted} lineWidth={1} dashed dashSize={0.12} gapSize={0.1} />}
      {layers.compare && p.theta !== 45 && (
        <>
          <Line points={ghost} color={palette.cobalt} lineWidth={1} dashed dashSize={0.08} gapSize={0.1} transparent opacity={0.7} />
          <Label3D position={[ghost[45][0], ghost[45][1] + 0.25, 0]} tone="second">
            {(90 - p.theta).toFixed(0)}°
          </Label3D>
        </>
      )}
      <Trail p={p} live={live} />
      <Ball live={live} />

      {/* H and R markers */}
      {layers.path && H - p.h > 0.5 && (
        <>
          <Line points={[[xTop * S, 0, 0], [xTop * S, H * S, 0]]} color={plate.rule} lineWidth={1} dashed dashSize={0.06} gapSize={0.06} />
          <Label3D position={[xTop * S, H * S + 0.3, 0]} tone="muted">
            H = {H.toFixed(1)} m
          </Label3D>
        </>
      )}
      <Label3D position={[R * S, -0.35, 0]} tone="fg">
        R = {R.toFixed(1)} m
      </Label3D>

      <VectorArrow quantity="velocity" visible={layers.velocity} scale={0.04} label="v" get={() => ({ from: at(), vec: [live.vx, live.vy, 0] })} />
      <VectorArrow quantity="velocity" component visible={layers.components} scale={0.04} label="vₓ" get={() => ({ from: at(), vec: [live.vx, 0, 0] })} />
      <VectorArrow quantity="velocity" component visible={layers.components} scale={0.04} label="v_y" get={() => (Math.abs(live.vy) > 0.2 ? { from: at(), vec: [0, live.vy, 0] } : null)} />
      <VectorArrow quantity="acceleration" visible={layers.acceleration} scale={0.05} label="g" get={() => ({ from: at(), vec: [0, -G, 0] })} />
    </>
  );
}

export default function ProjectileScene(props: {
  p: ProjectileParams;
  live: ProjectileState;
  layers: ProjectileLayers;
  drive?: (dt: number) => void;
  fill?: boolean;
}) {
  return (
    <SceneCanvas
      fill={props.fill}
      label={`A ball launched at ${props.p.theta.toFixed(0)} degrees and ${props.p.u.toFixed(1)} metres per second, flying along a parabola. Arrows show its velocity, the velocity's horizontal and vertical parts, and gravity.`}
      camera={{ position: [4.4, 2.6, 13.5], fov: 34 }}
      target={[4.4, 1.6, 0]}
      fallback={<ProjectileFallback p={props.p} live={props.live} />}
    >
      <ProjectileWorld {...props} />
    </SceneCanvas>
  );
}

/** 2D fallback: the path and the ball, drawn with SVG. */
function ProjectileFallback({ p, live }: { p: ProjectileParams; live: ProjectileState }) {
  const ball = useRef<SVGCircleElement>(null);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      ball.current?.setAttribute("cx", String(20 + live.x * 5.6));
      ball.current?.setAttribute("cy", String(280 - live.y * 5.6));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [live]);
  const pts = pathPoints(p, 60)
    .map(([x, y]) => `${20 + (x / S) * 5.6},${280 - (y / S) * 5.6}`)
    .join(" ");
  return (
    <svg viewBox="0 0 600 300" className="h-full w-full" aria-hidden>
      <line x1="10" y1="280" x2="590" y2="280" stroke="var(--plate-muted)" />
      <polyline points={pts} fill="none" stroke="var(--plate-muted)" strokeDasharray="4 4" />
      <circle ref={ball} r="5" fill="var(--paper)" />
    </svg>
  );
}
