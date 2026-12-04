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
import { LENGTH, profile, type TrackParams, type TrackState } from "./model";

/** World units per metre. */
const W = 0.08;
const BALL = 0.12;

export function TrackWorld({ p, live, showVelocity = true, drive }: { p: TrackParams; live: TrackState; showVelocity?: boolean; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const ball = useRef<THREE.Mesh>(null);
  const { line, ground } = useMemo(() => {
    const pts: [number, number, number][] = [];
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.3);
    for (let i = 0; i <= 300; i++) {
      const x = (LENGTH * i) / 300;
      const y = profile(p, x).y;
      pts.push([x * W, y * W, 0]);
      shape.lineTo(x * W, y * W);
    }
    shape.lineTo(LENGTH * W, -0.3);
    shape.closePath();
    return { line: pts, ground: new THREE.ShapeGeometry(shape) };
  }, [p]);

  /** Ball centre: sits on the track, offset along the surface normal. */
  const centre = () => {
    const { y, dy } = profile(p, live.x);
    const n = new THREE.Vector3(-dy, 1, 0).normalize();
    return new THREE.Vector3(live.x * W, y * W, 0).addScaledVector(n, BALL);
  };

  useFrame(() => ball.current?.position.copy(centre()));

  return (
    <>
      <FitView box={{ min: [-0.3, -0.4, 0], max: [LENGTH * W + 0.2, Math.max(p.h0, p.h1) * 1.25 * W + 0.4, 0] }} />
      <mesh geometry={ground}>
        <meshBasicMaterial color={plate.faint} transparent opacity={0.8} toneMapped={false} />
      </mesh>
      <Line points={line} color={palette.paper} lineWidth={1.5} />
      {/* Start height: without friction the ball can never rise above this line. */}
      <Line points={[[0, p.h0 * W, 0], [LENGTH * W, p.h0 * W, 0]]} color={palette.cobalt} lineWidth={1} dashed dashSize={0.08} gapSize={0.08} transparent opacity={0.7} />
      <Label3D position={[0.9, p.h0 * W + 0.18, 0]} tone="second">
        start height h₀ = {p.h0} m
      </Label3D>
      {p.h1 > 0 && (
        <Label3D position={[35 * W, p.h1 * W + 0.25, 0]} tone="muted">
          hill h₁ = {p.h1} m
        </Label3D>
      )}
      <mesh ref={ball}>
        <sphereGeometry args={[BALL, 24, 12]} />
        <meshBasicMaterial color={palette.paper} toneMapped={false} />
      </mesh>
      <VectorArrow
        quantity="velocity"
        visible={showVelocity}
        scale={0.04}
        label="v"
        get={() => {
          if (Math.abs(live.v) < 0.2) return null;
          const { dy } = profile(p, live.x);
          const t = new THREE.Vector3(1, dy, 0).normalize().multiplyScalar(live.v);
          return { from: centre().add(new THREE.Vector3(0, BALL + 0.05, 0)), vec: t };
        }}
      />
    </>
  );
}

export default function TrackScene(props: Parameters<typeof TrackWorld>[0] & { fill?: boolean; className?: string }) {
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      label="A ball rolls down a drop and over a hill. Its speed comes from trading height for motion."
      camera={{ position: [2.4, 1.2, 7], fov: 36 }}
      target={[2.4, 0.8, 0]}
    >
      <TrackWorld {...props} />
    </SceneCanvas>
  );
}
