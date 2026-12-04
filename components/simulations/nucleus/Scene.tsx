"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { CameraGoal } from "@/components/scenes/CameraGoal";
import { Label3D } from "@/components/scenes/Label3D";
import { M_H, M_N, NUCLIDES, bindingEnergy, curve, massDefect, nuclearRadius, nuclide, perNucleon, qValue, type Reaction } from "./model";

export type NucleusMode = "nucleus" | "size" | "defect" | "curve" | "react";

export type NucleusLive = {
  /** Reaction progress 0–1 */
  prog: number;
};

/** Nucleons packed as tightly as spheres allow, nearest the centre first. */
function packed(A: number, Z: number, r: number) {
  const pts: [number, number, number][] = [];
  const s = 2 * r * 0.92;
  const n = Math.ceil(Math.cbrt(A) * 1.3) + 1;
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++)
      for (let k = -n; k <= n; k++) {
        // face-centred cubic: offset alternate layers
        const x = (i + (j % 2 === 0 ? 0 : 0.5)) * s, y = j * s * 0.82, z = (k + (j % 2 === 0 ? 0 : 0.5) + (i % 2 ? 0.25 : 0)) * s * 0.9;
        pts.push([x, y, z]);
      }
  pts.sort((a, b) => a[0] ** 2 + a[1] ** 2 + a[2] ** 2 - (b[0] ** 2 + b[1] ** 2 + b[2] ** 2));
  const chosen = pts.slice(0, A);
  // spread the protons evenly through the nucleus
  const protons: [number, number, number][] = [], neutrons: [number, number, number][] = [];
  chosen.forEach((p, i) => (Math.floor(((i + 1) * Z) / A) > Math.floor((i * Z) / A) ? protons : neutrons).push(p));
  return { protons, neutrons };
}

function fill(m: THREE.InstancedMesh | null, pts: [number, number, number][]) {
  if (!m) return;
  const o = new THREE.Object3D();
  pts.forEach((p, i) => {
    o.position.set(...p);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.count = pts.length;
  m.instanceMatrix.needsUpdate = true;
}

/** A nucleus of A nucleons, Z of them protons (vermilion), the rest neutrons (paper). */
function Cluster({ A, Z, r = 0.045 }: { A: number; Z: number; r?: number }) {
  const p = useRef<THREE.InstancedMesh>(null);
  const n = useRef<THREE.InstancedMesh>(null);
  const pts = useMemo(() => packed(A, Z, r), [A, Z, r]);
  useLayoutEffect(() => {
    fill(p.current, pts.protons);
    fill(n.current, pts.neutrons);
  }, [pts]);
  return (
    <>
      <instancedMesh key={`p${A}-${Z}`} ref={p} args={[undefined, undefined, Math.max(1, Z)]} frustumCulled={false}>
        <sphereGeometry args={[r, 12, 8]} />
        <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
      </instancedMesh>
      <instancedMesh key={`n${A}-${Z}`} ref={n} args={[undefined, undefined, Math.max(1, A - Z)]} frustumCulled={false}>
        <sphereGeometry args={[r, 12, 8]} />
        <meshBasicMaterial color={palette.paper} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

function NucleusWorld({ sel }: { sel: string }) {
  const nu = nuclide(sel);
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y += dt * 0.3;
  });
  return (
    <>
      <group ref={g}>
        <Cluster A={nu.A} Z={nu.Z} r={0.07} />
      </group>
      <Label3D position={[0, -1.25, 0]} tone="fg">{`${nu.name}: Z = ${nu.Z} protons, A − Z = ${nu.A - nu.Z} neutrons`}</Label3D>
      <Label3D position={[0, -1.42, 0]} tone="muted">vermilion: protons · white: neutrons</Label3D>
    </>
  );
}

const SIZES = ["He4", "C12", "Fe56", "U238"];

function SizeWorld() {
  return (
    <>
      {SIZES.map((k, i) => {
        const nu = nuclide(k);
        const x = -1.7 + i * 1.05 + (i === 3 ? 0.2 : 0);
        return (
          <group key={k} position={[x, 0, 0]}>
            <Cluster A={nu.A} Z={nu.Z} r={0.045} />
            <Label3D position={[0, -0.85, 0]} tone="fg">{nu.name}</Label3D>
            <Label3D position={[0, -1.0, 0]} tone="muted">{`R = ${nuclearRadius(nu.A).toFixed(1)} fm`}</Label3D>
          </group>
        );
      })}
      <Label3D position={[0, 1.05, 0]} tone="muted">R = 1.2 A^(1/3) fm: volume ∝ A, so every nucleus has the same density (≈ 2.3 × 10¹⁷ kg/m³)</Label3D>
    </>
  );
}

function DefectWorld({ sel }: { sel: string }) {
  const nu = nuclide(sel);
  const beam = useRef<THREE.Group>(null);
  const loose = useMemo(() => {
    const pts: { p: [number, number, number]; proton: boolean }[] = [];
    const cols = Math.ceil(Math.sqrt(nu.A * 1.5));
    for (let i = 0; i < nu.A; i++) pts.push({ p: [((i % cols) - (cols - 1) / 2) * 0.075, Math.floor(i / cols) * 0.075 + 0.04, 0], proton: i < nu.Z });
    return pts;
  }, [nu]);
  // The separate nucleons are heavier: the beam tips towards them (tilt exaggerated).
  const tilt = 0.12;
  useFrame(() => {
    if (beam.current) beam.current.rotation.z = tilt;
  });
  const parts = nu.Z * M_H + (nu.A - nu.Z) * M_N;
  return (
    <>
      <Line points={[[0, -0.9, 0], [0, 0.55, 0]]} color={plate.muted} lineWidth={2} />
      <group ref={beam} position={[0, 0.55, 0]}>
        <Line points={[[-1.2, 0, 0], [1.2, 0, 0]]} color={palette.paper} lineWidth={2.5} />
        <group position={[-1.1, -0.5, 0]} rotation={[0, 0, -tilt]}>
          <Line points={[[-0.4, 0, 0], [0.4, 0, 0]]} color={plate.muted} lineWidth={2} />
          {loose.map((d, i) => (
            <mesh key={i} position={d.p}>
              <sphereGeometry args={[0.03, 8, 6]} />
              <meshBasicMaterial color={d.proton ? palette.vermilion : palette.paper} toneMapped={false} />
            </mesh>
          ))}
        </group>
        <group position={[1.1, -0.5, 0]} rotation={[0, 0, -tilt]}>
          <Line points={[[-0.4, 0, 0], [0.4, 0, 0]]} color={plate.muted} lineWidth={2} />
          <group position={[0, 0.03 + Math.cbrt(nu.A) * 0.05, 0]}>
            <Cluster A={nu.A} Z={nu.Z} r={0.035} />
          </group>
        </group>
      </group>
      <Label3D position={[-1.1, -0.45, 0]} tone="fg">{`${nu.Z} ¹H + ${nu.A - nu.Z} n = ${parts.toFixed(6)} u`}</Label3D>
      <Label3D position={[1.1, 0.35, 0]} tone="fg">{`${nu.name} atom = ${nu.mass.toFixed(6)} u`}</Label3D>
      <Label3D position={[0, -1.15, 0]} tone="accent">{`Δm = ${massDefect(nu).toFixed(6)} u   →   B = Δm c² = ${bindingEnergy(nu).toFixed(1)} MeV`}</Label3D>
    </>
  );
}

const px = (A: number) => -1.8 + (3.6 * A) / 240;
const py = (b: number) => -1.0 + (2.0 * b) / 9;

function CurveWorld({ sel }: { sel: string }) {
  const nu = nuclide(sel);
  const line = useMemo(() => Array.from({ length: 237 }, (_, i) => [px(i + 4), py(Math.max(0, curve(i + 4))), 0] as [number, number, number]), []);
  return (
    <>
      <Line points={[[px(0), py(9.3), 0], [px(0), py(0), 0], [px(245), py(0), 0]]} color={plate.muted} lineWidth={1} />
      {[2, 4, 6, 8].map((b) => (
        <group key={b}>
          <Line points={[[px(0), py(b), 0], [px(240), py(b), 0]]} color={plate.rule} lineWidth={1} />
          <Label3D position={[px(0) - 0.05, py(b), 0]} tone="muted" align="right">{`${b}`}</Label3D>
        </group>
      ))}
      {[50, 100, 150, 200].map((A) => (
        <Label3D key={A} position={[px(A), py(0) - 0.1, 0]} tone="muted">{`${A}`}</Label3D>
      ))}
      <Label3D position={[px(120), py(0) - 0.27, 0]} tone="muted">mass number A</Label3D>
      <Label3D position={[px(0) + 0.05, py(9.3) + 0.1, 0]} tone="muted" align="left">B/A (MeV)</Label3D>
      <Line points={line} color={palette.cobalt} lineWidth={2} />
      {NUCLIDES.map((n) => (
        <group key={n.key} position={[px(n.A), py(perNucleon(n)), 0.01]}>
          <mesh>
            <sphereGeometry args={[n.key === sel ? 0.05 : 0.03, 12, 8]} />
            <meshBasicMaterial color={n.key === sel ? palette.vermilion : palette.paper} toneMapped={false} />
          </mesh>
          {(n.key === sel || ["He4", "Fe56", "U235", "H2"].includes(n.key)) && (
            <Label3D position={[0.06, 0.1, 0]} tone={n.key === sel ? "accent" : "muted"} align="left">
              {n.key === sel ? `${n.name}: ${perNucleon(n).toFixed(2)} MeV` : n.name}
            </Label3D>
          )}
        </group>
      ))}
      <group position={[1.4, 0.2, 0]} scale={0.8}>
        <Cluster A={nu.A} Z={nu.Z} r={0.035} />
      </group>
      <Label3D position={[1.4, -0.22, 0]} tone="accent">{nu.name}</Label3D>
      <Label3D position={[0, 1.2, 0]} tone="muted">blue: the liquid-drop formula · dots: measured nuclei</Label3D>
    </>
  );
}

function ReactWorld({ live, reaction }: { live: NucleusLive; reaction: Reaction }) {
  const a = useRef<THREE.Group>(null);
  const b = useRef<THREE.Group>(null);
  const whole = useRef<THREE.Group>(null);
  const ns = useRef<THREE.Group>(null);
  const flash = useRef<THREE.Group>(null);
  const fission = reaction === "fission";
  useFrame(() => {
    const p = live.prog;
    const after = p > 0.55;
    if (fission) {
      // a neutron arrives, the nucleus wobbles and splits; fragments and 3 neutrons fly out
      if (whole.current) {
        whole.current.visible = !after;
        const s = p > 0.35 ? (p - 0.35) / 0.2 : 0;
        whole.current.scale.set(1 + 0.5 * s, 1 - 0.2 * s, 1 - 0.2 * s);
      }
      const d = after ? (p - 0.55) * 3 : 0;
      a.current?.position.set(-0.35 - d, 0.05 * d, 0);
      b.current?.position.set(0.35 + d, -0.05 * d, 0);
      if (a.current) a.current.visible = after;
      if (b.current) b.current.visible = after;
      ns.current?.children.forEach((c, i) => {
        if (i === 0) {
          c.position.set(-2.1 + Math.min(p / 0.35, 1) * 1.6, 0, 0);
          c.visible = p < 0.38;
        } else {
          const ang = (i - 1) * 2.1 + 0.4;
          c.position.set(Math.cos(ang) * d * 1.2, Math.sin(ang) * d * 1.2, 0);
          c.visible = after;
        }
      });
    } else {
      // D and T approach and fuse into ⁴He + n
      const x = p < 0.5 ? 1.3 * (1 - p / 0.5) + 0.12 : 0;
      a.current?.position.set(-x, 0, 0);
      b.current?.position.set(x, 0, 0);
      if (a.current) a.current.visible = !after;
      if (b.current) b.current.visible = !after;
      if (whole.current) {
        whole.current.visible = after;
        whole.current.position.set(-(p - 0.55) * 0.8, 0, 0);
      }
      ns.current?.children.forEach((c, i) => {
        c.visible = after && i === 1;
        c.position.set((p - 0.55) * 4, 0.1, 0);
      });
    }
    if (flash.current) flash.current.visible = after;
  });
  const n = () => (
    <mesh>
      <sphereGeometry args={[0.045, 12, 8]} />
      <meshBasicMaterial color={palette.paper} toneMapped={false} />
    </mesh>
  );
  return (
    <>
      {fission ? (
        <>
          <group ref={whole}>
            <Cluster A={235} Z={92} r={0.04} />
          </group>
          <group ref={a} visible={false}>
            <Cluster A={141} Z={56} r={0.04} />
          </group>
          <group ref={b} visible={false}>
            <Cluster A={92} Z={36} r={0.04} />
          </group>
        </>
      ) : (
        <>
          <group ref={a}>
            <Cluster A={2} Z={1} r={0.07} />
          </group>
          <group ref={b}>
            <Cluster A={3} Z={1} r={0.07} />
          </group>
          <group ref={whole} visible={false}>
            <Cluster A={4} Z={2} r={0.07} />
          </group>
        </>
      )}
      <group ref={ns}>
        <group>{n()}</group>
        <group visible={false}>{n()}</group>
        <group visible={false}>{n()}</group>
        <group visible={false}>{n()}</group>
      </group>
      <group ref={flash} visible={false}>
        <Label3D position={[0, 1.0, 0]} tone="accent">{`Q = ${qValue(reaction).toFixed(1)} MeV released`}</Label3D>
      </group>
      <Label3D position={[0, -1.2, 0]} tone="muted">
        {fission ? "²³⁵U + n → ¹⁴¹Ba + ⁹²Kr + 3n" : "²H + ³H → ⁴He + n"}
      </Label3D>
    </>
  );
}

const VIEW: Record<NucleusMode, { position: [number, number, number]; target: [number, number, number] }> = {
  nucleus: { position: [0, 0.3, 3.6], target: [0, -0.15, 0] },
  size: { position: [0, 0.3, 4.4], target: [0, -0.05, 0] },
  defect: { position: [0, 0, 4.2], target: [0, -0.2, 0] },
  curve: { position: [0, 0, 4.2], target: [0, 0, 0] },
  react: { position: [0, 0.2, 4.0], target: [0, -0.1, 0] },
};

export function NucleusWorldRoot({ mode, live, sel = "Fe56", reaction = "fission", drive }: { mode: NucleusMode; live: NucleusLive; sel?: string; reaction?: Reaction; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return (
    <>
      <CameraGoal {...VIEW[mode]} />
      {mode === "nucleus" && <NucleusWorld sel={sel} />}
      {mode === "size" && <SizeWorld />}
      {mode === "defect" && <DefectWorld sel={sel} />}
      {mode === "curve" && <CurveWorld sel={sel} />}
      {mode === "react" && <ReactWorld key={reaction} live={live} reaction={reaction} />}
    </>
  );
}

export default function NucleusScene(props: Parameters<typeof NucleusWorldRoot>[0] & { fill?: boolean; className?: string }) {
  const v = VIEW[props.mode];
  return (
    <SceneCanvas
      fill={props.fill}
      className={props.className}
      orbit={props.mode === "nucleus" || props.mode === "size"}
      label="Nuclei: protons and neutrons packed together, the binding energy per nucleon across the elements, and fission and fusion."
      camera={{ position: v.position, fov: 36 }}
      target={v.target}
    >
      <NucleusWorldRoot {...props} />
    </SceneCanvas>
  );
}
