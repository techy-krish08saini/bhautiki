"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { VectorArrow } from "@/components/scenes/VectorArrow";
import { Label3D } from "@/components/scenes/Label3D";
import { useDragOnPlane } from "@/components/scenes/useDrag";
import { GM, RE, SECTORS, initialState, predictPath, type OrbitParams, type OrbitState } from "./model";
import { useOrbitShape } from "./shape";

/** World units are Earth radii. Velocity arrows: world units per km/s. */
const V_SCALE = 0.15;
const G_SCALE = 0.09; // per m/s²

export type OrbitLayers = { velocity: boolean; force: boolean; path: boolean; sectors: boolean };

function Earth() {
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.995, 48, 24]} />
        <meshBasicMaterial color={plate.faint} toneMapped={false} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <sphereGeometry args={[1, 24, 12]} />
        <meshBasicMaterial color={plate.rule} wireframe toneMapped={false} />
      </mesh>
      <Label3D position={[0, -1.35, 0]} tone="muted">
        Earth
      </Label3D>
    </group>
  );
}

function Rings() {
  return (
    <>
      {[2, 4, 6].map((r) => (
        <group key={r}>
          <Line
            points={Array.from({ length: 97 }, (_, i) => {
              const a = (i / 96) * Math.PI * 2;
              return [r * Math.cos(a), r * Math.sin(a), 0] as [number, number, number];
            })}
            color={plate.faint}
            lineWidth={1}
          />
          <Label3D position={[r * 0.707 + 0.15, r * 0.707 + 0.15, 0]} tone="muted">
            {r} R⊕
          </Label3D>
        </group>
      ))}
    </>
  );
}

function Sectors({ shape, live, visible }: { shape: ReturnType<typeof useOrbitShape>; live: OrbitState; visible: boolean }) {
  const geos = useMemo(
    () =>
      shape.sectors.map((s) => {
        const tri: number[] = [];
        for (let i = 0; i + 3 < s.pts.length; i += 2) tri.push(0, 0, 0, s.pts[i], s.pts[i + 1], 0, s.pts[i + 2], s.pts[i + 3], 0);
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(tri, 3));
        return g;
      }),
    [shape],
  );
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const T = shape.el.T;
    const cur = Number.isFinite(T) ? Math.floor(((live.t % T) / T) * SECTORS) : -1;
    refs.current.forEach((m, k) => {
      if (!m) return;
      const mat = m.material as THREE.MeshBasicMaterial;
      m.visible = visible;
      mat.color.set(k === cur ? palette.vermilion : palette.paper);
      mat.opacity = k === cur ? 0.3 : k % 2 ? 0.05 : 0.11;
    });
  });
  return (
    <>
      {geos.map((g, k) => (
        <mesh key={k} geometry={g} ref={(el) => { refs.current[k] = el; }}>
          <meshBasicMaterial transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

export function OrbitWorld({
  p,
  live,
  layers,
  drive,
  onDragSatellite,
  onDragVelocity,
  onDragEnd,
}: {
  p: OrbitParams;
  live: OrbitState;
  layers: OrbitLayers;
  drive?: (dt: number) => void;
  onDragSatellite?: (r0: number, phi: number) => void;
  onDragVelocity?: (v0: number, alpha: number) => void;
  onDragEnd?: () => void;
}) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const shape = useOrbitShape(p);
  const sat = useRef<THREE.Group>(null);
  const pos = () => new THREE.Vector3(live.x / RE, live.y / RE, 0);
  const s0 = useMemo(() => initialState(p), [p]);
  const start: [number, number, number] = [s0.x / RE, s0.y / RE, 0];
  const tip: [number, number, number] = [start[0] + (s0.vx / 1000) * V_SCALE, start[1] + (s0.vy / 1000) * V_SCALE, 0];
  const pathPts = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let i = 0; i < shape.path.length; i += 2) out.push([shape.path[i], shape.path[i + 1], 0]);
    return out;
  }, [shape]);

  const dragSat = useDragOnPlane({
    normal: [0, 0, 1],
    onDrag: (pt) => {
      const r = Math.min(6.5, Math.max(1.1, Math.hypot(pt.x, pt.y)));
      onDragSatellite?.(Math.round(r * 20) / 20, Math.round((Math.atan2(pt.y, pt.x) * 180) / Math.PI));
    },
    onEnd: onDragEnd,
  });
  const dragVel = useDragOnPlane({
    normal: [0, 0, 1],
    onDrag: (pt) => {
      const sx = start[0], sy = start[1];
      const dx = pt.x - sx, dy = pt.y - sy;
      const v0 = Math.min(14, Math.hypot(dx, dy) / V_SCALE);
      // Angle from the sideways (tangential) direction, positive outward.
      const ph = (p.phi * Math.PI) / 180;
      const along = dx * -Math.sin(ph) + dy * Math.cos(ph);
      const out = dx * Math.cos(ph) + dy * Math.sin(ph);
      const alpha = Math.max(-80, Math.min(80, (Math.atan2(out, along) * 180) / Math.PI));
      onDragVelocity?.(Math.round(v0 * 20) / 20, Math.round(alpha));
    },
    onEnd: onDragEnd,
  });

  useFrame(() => {
    sat.current?.position.copy(pos());
  });

  return (
    <>
      <Earth />
      <Rings />
      {layers.path && pathPts.length > 1 && (
        <Line points={pathPts} color={shape.el.kind === "falls" ? palette.vermilion : plate.muted} lineWidth={1} dashed dashSize={0.1} gapSize={0.08} />
      )}
      {shape.sectors.length > 0 && <Sectors shape={shape} live={live} visible={layers.sectors} />}
      <group ref={sat}>
        <mesh>
          <sphereGeometry args={[0.07, 20, 10]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
      </group>
      {onDragSatellite && (
        <group position={start}>
          <mesh {...dragSat}>
            <sphereGeometry args={[0.3, 12, 8]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <mesh>
            <torusGeometry args={[0.13, 0.01, 8, 32]} />
            <meshBasicMaterial color={palette.paper} toneMapped={false} />
          </mesh>
          <Label3D position={[0, -0.32, 0]} tone="muted">
            start
          </Label3D>
        </group>
      )}
      {onDragVelocity && <Line points={[start, tip]} color={palette.cobalt} lineWidth={1} dashed dashSize={0.06} gapSize={0.05} />}
      {onDragVelocity && (
        <group position={tip}>
          <mesh {...dragVel}>
            <sphereGeometry args={[0.22, 12, 8]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <mesh>
            <torusGeometry args={[0.09, 0.012, 8, 32]} />
            <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
          </mesh>
        </group>
      )}
      <VectorArrow quantity="velocity" visible={layers.velocity} scale={V_SCALE} label="v" get={() => ({ from: pos(), vec: [live.vx / 1000, live.vy / 1000, 0] })} />
      <VectorArrow
        quantity="force"
        visible={layers.force}
        scale={G_SCALE}
        label="g"
        get={() => {
          if (live.crashed) return null;
          const r = Math.hypot(live.x, live.y);
          const a = GM / (r * r); // m/s², toward the centre
          return { from: pos(), vec: [(-live.x / r) * a, (-live.y / r) * a, 0] };
        }}
      />
    </>
  );
}

export default function OrbitScene(props: Parameters<typeof OrbitWorld>[0] & { fill?: boolean }) {
  return (
    <SceneCanvas
      fill={props.fill}
      label="A satellite around the Earth. Its path depends on its launch speed: it falls, circles, follows an ellipse or escapes."
      camera={{ position: [0, -6.5, 11], fov: 40 }}
      target={[0, 0, 0]}
      fallback={<OrbitFallback p={props.p} live={props.live} />}
    >
      <OrbitWorld {...props} />
    </SceneCanvas>
  );
}

function OrbitFallback({ p, live }: { p: OrbitParams; live: OrbitState }) {
  const dot = useRef<SVGCircleElement>(null);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      dot.current?.setAttribute("cx", String((live.x / RE) * 30));
      dot.current?.setAttribute("cy", String((-live.y / RE) * 30));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [live]);
  const path = predictPath(p, 300);
  const pts: string[] = [];
  for (let i = 0; i < path.length; i += 2) pts.push(`${path[i] * 30},${-path[i + 1] * 30}`);
  return (
    <svg viewBox="-220 -220 440 440" className="h-full w-full" aria-hidden>
      <circle r="30" fill="var(--plate-rule)" />
      <polyline points={pts.join(" ")} fill="none" stroke="var(--plate-muted)" strokeDasharray="4 4" />
      <circle ref={dot} r="4" fill="var(--paper)" />
    </svg>
  );
}
