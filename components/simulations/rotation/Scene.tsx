"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { CameraGoal } from "@/components/scenes/CameraGoal";
import { VectorArrow } from "@/components/scenes/VectorArrow";
import { Label3D } from "@/components/scenes/Label3D";
import { G, centreOfMass, type LeverParams, type StoolParams, type StoolState } from "./model";

/** World units per metre. */
const W = 1.6;

export type LeverState = { angle: number; w: number };
export type RotMode = "stool" | "lever";

function Stool({ p, s }: { p: StoolParams; s: StoolState }) {
  const spin = useRef<THREE.Group>(null);
  const left = useRef<THREE.Mesh>(null);
  const right = useRef<THREE.Mesh>(null);
  const arm = useRef<THREE.Mesh>(null);
  const size = 0.07 + 0.035 * Math.cbrt(p.m);
  useFrame(() => {
    spin.current?.rotation.set(0, s.angle, 0);
    left.current?.position.set(-s.r * W, 0.55, 0);
    right.current?.position.set(s.r * W, 0.55, 0);
    arm.current?.scale.set(Math.max(0.05, 2 * s.r * W), 1, 1);
  });
  const rim = () => {
    const a = s.angle;
    return new THREE.Vector3(Math.cos(a) * s.r * W, 0.55, -Math.sin(a) * s.r * W);
  };
  return (
    <group>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.6, 12]} />
        <meshBasicMaterial color={plate.muted} toneMapped={false} />
      </mesh>
      <group ref={spin}>
        <mesh rotation={[0, 0, 0]}>
          <cylinderGeometry args={[0.75, 0.75, 0.05, 48]} />
          <meshBasicMaterial color={plate.faint} transparent opacity={0.85} toneMapped={false} />
        </mesh>
        <Line points={Array.from({ length: 49 }, (_, i) => [0.75 * Math.cos((i / 48) * Math.PI * 2), 0.03, 0.75 * Math.sin((i / 48) * Math.PI * 2)] as [number, number, number])} color={palette.paper} lineWidth={1} />
        <Line points={[[0, 0.03, 0], [0.75, 0.03, 0]]} color={palette.paper} lineWidth={1} />
        <mesh ref={arm} position={[0, 0.55, 0]}>
          <boxGeometry args={[1, 0.02, 0.02]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
        <mesh ref={left}>
          <sphereGeometry args={[size, 20, 10]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
        <mesh ref={right}>
          <sphereGeometry args={[size, 20, 10]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
      </group>
      <VectorArrow quantity="velocity" scale={0.45} label="ω" get={() => (Math.abs(s.omega) < 0.05 ? null : { from: [0, 0.6, 0], vec: [0, s.omega, 0] })} />
      <VectorArrow
        quantity="velocity"
        scale={0.25}
        label="v = ωr"
        get={() => {
          const a = s.angle;
          const v = s.omega * s.r; // m/s
          return Math.abs(v) < 0.05 ? null : { from: rim(), vec: [-Math.sin(a) * v, 0, -Math.cos(a) * v] };
        }}
      />
      <VectorArrow
        quantity="force"
        scale={0.05}
        label="push"
        get={() => {
          if (!p.pushing || p.torque <= 0) return null;
          const a = s.angle;
          const at = new THREE.Vector3(Math.cos(a) * 0.75, 0.05, -Math.sin(a) * 0.75);
          const F = p.torque / 0.75; // force at the platform's rim that gives this torque
          return { from: at, vec: [-Math.sin(a) * F, 0, -Math.cos(a) * F] };
        }}
      />
    </group>
  );
}

function Lever({ p, s, showCom }: { p: LeverParams; s: LeverState; showCom: boolean }) {
  const beam = useRef<THREE.Group>(null);
  useFrame(() => beam.current?.rotation.set(0, 0, s.angle));
  const box = (m: number) => 0.1 + 0.05 * Math.cbrt(m);
  const X = centreOfMass(p);
  return (
    <group>
      <mesh position={[0, -0.18, 0]} rotation={[0, 0, 0]}>
        <coneGeometry args={[0.16, 0.3, 3]} />
        <meshBasicMaterial color={plate.muted} toneMapped={false} />
      </mesh>
      <Line points={[[-1.6, -0.33, 0], [1.6, -0.33, 0]]} color={plate.rule} lineWidth={1} />
      <group ref={beam}>
        <mesh>
          <boxGeometry args={[2.6, 0.05, 0.1]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
        {[-1, 1].map((side) => {
          const d = side < 0 ? p.d1 : p.d2;
          const m = side < 0 ? p.m1 : p.m2;
          const b = box(m);
          return (
            <group key={side} position={[side * d * W, 0, 0]}>
              <Line points={[[0, 0, 0], [0, -0.25, 0]]} color={plate.muted} lineWidth={1} />
              <mesh position={[0, -0.25 - b / 2, 0]}>
                <boxGeometry args={[b, b, b]} />
                <meshBasicMaterial color={plate.faint} toneMapped={false} />
              </mesh>
              <lineSegments position={[0, -0.25 - b / 2, 0]}>
                <edgesGeometry args={[new THREE.BoxGeometry(b, b, b)]} />
                <lineBasicMaterial color={palette.paper} toneMapped={false} />
              </lineSegments>
              <Label3D position={[0, -0.32 - b - 0.12, 0]} tone="fg">
                {m} kg
              </Label3D>
              <Line points={[[0, 0.12, 0], [-side * d * W, 0.12, 0]]} color={plate.muted} lineWidth={1} />
              <Label3D position={[(-side * d * W) / 2, 0.24, 0]} tone="muted">
                {side < 0 ? "d₁" : "d₂"} = {d.toFixed(2)} m
              </Label3D>
            </group>
          );
        })}
        {showCom && (
          <group position={[X * W, 0, 0]}>
            <mesh rotation={[0, 0, 0]}>
              <torusGeometry args={[0.07, 0.012, 8, 24]} />
              <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
            </mesh>
            <Label3D position={[0, 0.42, 0]} tone="second">
              centre of mass
            </Label3D>
          </group>
        )}
      </group>
      {[-1, 1].map((side) => (
        <VectorArrow
          key={side}
          quantity="force"
          scale={0.025}
          label={side < 0 ? "m₁g" : "m₂g"}
          get={() => {
            const d = (side < 0 ? p.d1 : p.d2) * W * side;
            const m = side < 0 ? p.m1 : p.m2;
            const b = box(m);
            const x = d * Math.cos(s.angle), y = d * Math.sin(s.angle) - 0.25 - b;
            return { from: [x, y, 0.12], vec: [0, -m * G, 0] };
          }}
        />
      ))}
    </group>
  );
}

export function RotationWorld({
  mode,
  stool,
  stoolState,
  lever,
  leverState,
  showCom = false,
  drive,
}: {
  mode: RotMode;
  stool: StoolParams;
  stoolState: StoolState;
  lever: LeverParams;
  leverState: LeverState;
  showCom?: boolean;
  drive?: (dt: number) => void;
}) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return mode === "stool" ? <Stool p={stool} s={stoolState} /> : <Lever p={lever} s={leverState} showCom={showCom} />;
}

const VIEW: Record<RotMode, { position: [number, number, number]; target: [number, number, number] }> = {
  stool: { position: [0, 2.6, 4.2], target: [0, 0.3, 0] },
  lever: { position: [0, 0.4, 4.6], target: [0, -0.2, 0] },
};

export default function RotationScene(props: Parameters<typeof RotationWorld>[0] & { fill?: boolean }) {
  return (
    <SceneCanvas
      fill={props.fill}
      label={props.mode === "stool" ? "A spinning platform carrying two masses on an arm. Moving the masses in makes it spin faster." : "A beam balanced on a pivot with a load on each side."}
      camera={{ position: VIEW[props.mode].position, fov: 36 }}
      target={VIEW[props.mode].target}
    >
      {/* Each set-up has its own view; glide between them rather than remount the canvas. */}
      <CameraGoal {...VIEW[props.mode]} />
      <RotationWorld {...props} />
    </SceneCanvas>
  );
}
