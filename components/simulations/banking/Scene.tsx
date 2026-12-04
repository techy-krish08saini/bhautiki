"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { VectorArrow } from "@/components/scenes/VectorArrow";
import { Label3D } from "@/components/scenes/Label3D";
import { G, analyse, type BankParams, type CarState } from "./model";

/** The track is always drawn with radius R world units; r in metres sets the scale. */
const R = 2.1;
const F_SCALE = 0.065; // world units per m/s² (forces are drawn per kg)

export type BankLayers = { weight: boolean; normal: boolean; friction: boolean; net: boolean; reaction: boolean };

function Track({ p }: { p: BankParams }) {
  const k = R / p.r;
  const tan = Math.tan((p.theta * Math.PI) / 180);
  const { geo, rings } = useMemo(() => {
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const rho = p.r * (0.85 + (0.3 * i) / 12); // m
      prof.push(new THREE.Vector2(rho * k, (rho - p.r) * tan * k));
    }
    const g = new THREE.LatheGeometry(prof, 96);
    const ring = (f: number) =>
      Array.from({ length: 97 }, (_, i) => {
        const a = (i / 96) * Math.PI * 2;
        const rho = p.r * f;
        return [rho * k * Math.cos(a), (rho - p.r) * tan * k, rho * k * Math.sin(a)] as [number, number, number];
      });
    return { geo: g, rings: [ring(0.85), ring(1), ring(1.15)] };
  }, [p.r, k, tan]);
  return (
    <group>
      <mesh geometry={geo}>
        <meshBasicMaterial color={plate.faint} transparent opacity={0.75} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <Line points={rings[0]} color={plate.muted} lineWidth={1} />
      <Line points={rings[1]} color={plate.rule} lineWidth={1} dashed dashSize={0.12} gapSize={0.1} />
      <Line points={rings[2]} color={plate.muted} lineWidth={1} />
      <Line points={[[0, -0.6, 0], [0, 0.6, 0]]} color={plate.muted} lineWidth={1} />
      <Line points={[[0, 0, 0], [R, 0, 0]]} color={plate.rule} lineWidth={1} dashed dashSize={0.08} gapSize={0.08} />
      <Label3D position={[R / 2, 0.15, 0]} tone="muted">
        r = {p.r.toFixed(0)} m
      </Label3D>
      <Label3D position={[0, 0.8, 0]} tone="muted">
        centre
      </Label3D>
    </group>
  );
}

const tmp = {
  pos: new THREE.Vector3(),
  rhat: new THREE.Vector3(),
  fwd: new THREE.Vector3(),
  up: new THREE.Vector3(),
  side: new THREE.Vector3(),
  m: new THREE.Matrix4(),
};

export function BankWorld({ p, live, layers, drive }: { p: BankParams; live: CarState; layers: BankLayers; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const car = useRef<THREE.Group>(null);
  const edges = useRef<THREE.LineBasicMaterial>(null);
  const a = analyse(p);
  const th = (p.theta * Math.PI) / 180;
  const k = R / p.r;

  /** Car position (world), outward unit vector and the surface normal. */
  const frame = () => {
    const rho = Math.hypot(live.x, live.z) || p.r;
    tmp.rhat.set(live.x / rho, 0, live.z / rho);
    const y = (rho - p.r) * Math.tan(th) * k;
    tmp.pos.set(live.x * k, y + 0.01, live.z * k);
    tmp.up.copy(tmp.rhat).multiplyScalar(-Math.sin(th)).add(new THREE.Vector3(0, Math.cos(th), 0)); // surface normal
    return { pos: tmp.pos.clone(), rhat: tmp.rhat.clone(), n: tmp.up.clone() };
  };
  /** Friction per kg, along the slope; at its limit when slipping. */
  const friction = () => (a.verdict === "holds" ? a.f : a.verdict === "slides-out" ? a.fmax : -a.fmax);

  useFrame(() => {
    const c = car.current;
    if (!c) return;
    const { pos, n } = frame();
    c.position.copy(pos);
    tmp.fwd.set(live.vx, 0, live.vz);
    if (tmp.fwd.lengthSq() < 1e-9) tmp.fwd.set(0, 0, -1);
    tmp.fwd.normalize();
    tmp.side.crossVectors(tmp.fwd, n).normalize();
    tmp.fwd.crossVectors(n, tmp.side).normalize();
    tmp.m.makeBasis(tmp.fwd, n, tmp.side);
    c.quaternion.setFromRotationMatrix(tmp.m);
    edges.current?.color.set(a.verdict === "holds" ? palette.paper : palette.vermilion);
  });

  const at = (lift = 0.12) => {
    const { pos, n } = frame();
    return pos.add(n.multiplyScalar(lift));
  };
  const slope = () => {
    const { rhat } = frame();
    // down-slope direction: toward the centre and down along the surface
    return rhat.multiplyScalar(-Math.cos(th)).add(new THREE.Vector3(0, -Math.sin(th), 0)).normalize();
  };

  return (
    <>
      <Track p={p} />
      <group ref={car}>
        <mesh position={[0, 0.07, 0]}>
          <boxGeometry args={[0.34, 0.12, 0.17]} />
          <meshBasicMaterial color={plate.faint} toneMapped={false} />
        </mesh>
        <lineSegments position={[0, 0.07, 0]}>
          <edgesGeometry args={[new THREE.BoxGeometry(0.34, 0.12, 0.17)]} />
          <lineBasicMaterial ref={edges} color={palette.paper} toneMapped={false} />
        </lineSegments>
        <lineSegments position={[-0.03, 0.17, 0]}>
          <edgesGeometry args={[new THREE.BoxGeometry(0.17, 0.08, 0.15)]} />
          <lineBasicMaterial color={palette.paper} toneMapped={false} />
        </lineSegments>
      </group>
      <VectorArrow quantity="force" visible={layers.weight} scale={F_SCALE} label="mg" get={() => ({ from: at(), vec: [0, -G, 0] })} />
      <VectorArrow quantity="force" visible={layers.normal} scale={F_SCALE} label="N" get={() => ({ from: at(), vec: frame().n.multiplyScalar(a.n) })} />
      <VectorArrow
        quantity="force"
        visible={layers.friction}
        scale={F_SCALE}
        label="f"
        get={() => (Math.abs(friction()) < 0.05 ? null : { from: at(0.02), vec: slope().multiplyScalar(friction()) })}
      />
      <VectorArrow
        quantity="acceleration"
        visible={layers.net}
        scale={F_SCALE}
        label={a.verdict === "holds" ? "net = v²/r" : "net"}
        get={() => {
          const { rhat } = frame();
          const inward = a.verdict === "holds" ? a.ac : a.aIn;
          return inward < 0.05 ? null : { from: at(0.3), vec: rhat.multiplyScalar(-inward) };
        }}
      />
      <VectorArrow
        quantity="force"
        component
        visible={layers.reaction}
        scale={F_SCALE * 0.7}
        label="on the road"
        get={() => {
          const { pos, n } = frame();
          return { from: pos, vec: n.multiplyScalar(-a.n) };
        }}
      />
    </>
  );
}

export default function BankScene(props: Parameters<typeof BankWorld>[0] & { fill?: boolean }) {
  return (
    <SceneCanvas
      fill={props.fill}
      label="A car going round a banked curve, with its weight, the normal force, friction and the net force toward the centre."
      camera={{ position: [0, 3.9, 5.4], fov: 38 }}
      target={[0, 0, 0]}
    >
      <BankWorld {...props} />
    </SceneCanvas>
  );
}
