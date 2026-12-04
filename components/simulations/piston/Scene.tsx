"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import { SceneHtml as Html } from "@/components/scenes/SceneHtml";
import * as THREE from "three";
import { palette, plate } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { Label3D } from "@/components/scenes/Label3D";
import { V1, T1, along, type PistonParams } from "./model";

const RAD = 0.42;
const HV = 0.75; // world height per V₁ of gas
const MOLS = 46;
// P–V plot box
const PX = 0.9, PY = -1.0, PW = 2.2, PH = 2.1, VMAX = 2.6, PMAX = 300; // L, kPa

export type PistonLive = { s: number };

const toPlot = (V: number, P: number): [number, number, number] => [PX + (V * 1000 / VMAX) * PW, PY + (P / 1000 / PMAX) * PH, 0];

function Cylinder({ p, live, holdHeat = false }: { p: PistonParams; live: PistonLive; holdHeat?: boolean }) {
  const pis = useRef<THREE.Group>(null);
  const mols = useRef<THREE.InstancedMesh>(null);
  const heatIn = useRef<THREE.Group>(null);
  const heatOut = useRef<THREE.Group>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => Array.from({ length: MOLS }, (_, i) => ({ a: (i * 2.39996) % (Math.PI * 2), r: Math.sqrt(((i * 7) % MOLS) / MOLS) * 0.85, h: ((i * 0.618) % 1), w: 0.6 + ((i * 13) % 10) / 10 })), []);
  const time = useRef(0);
  useFrame((_, dt) => {
    const g = along(p, live.s);
    const h = (g.V / V1) * HV;
    pis.current?.position.set(0, -0.9 + h, 0);
    time.current += Math.min(dt, 1 / 30) * Math.sqrt(g.T / T1); // molecules move faster when hotter
    const m = mols.current;
    if (m) {
      seeds.forEach((sd, i) => {
        const t = time.current * sd.w;
        const y = (sd.h + t * 0.8) % 2;
        const yy = y < 1 ? y : 2 - y; // bounce between bottom and piston
        obj.position.set(Math.cos(sd.a + t) * sd.r * RAD, -0.9 + 0.04 + yy * (h - 0.08), Math.sin(sd.a + t) * sd.r * RAD);
        obj.updateMatrix();
        m.setMatrixAt(i, obj.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
    // Is heat flowing in or out on this part of the process? Compare Q a little further along.
    // (At the very end, look just behind instead, so the direction does not drop to zero.)
    const s0 = Math.min(live.s, 0.99);
    const dQ = along(p, s0 + 0.01).Q - along(p, s0).Q;
    // In the lab the arrows stop when the process ends. In a scrolled concept they stay,
    // otherwise they blink whenever the reader pauses near the end of a step.
    const moving = holdHeat || live.s < 1;
    if (heatIn.current) heatIn.current.visible = moving && dQ > 1e-3;
    if (heatOut.current) heatOut.current.visible = moving && dQ < -1e-3;
  });
  const ring = (y: number) => Array.from({ length: 41 }, (_, i) => [RAD * Math.cos((i / 40) * Math.PI * 2), y, RAD * Math.sin((i / 40) * Math.PI * 2)] as [number, number, number]);
  return (
    <group position={[-1.2, 0, 0]}>
      <Line points={ring(-0.9)} color={palette.paper} lineWidth={1} />
      <Line points={[[-RAD, -0.9, 0], [-RAD, 1.3, 0]]} color={palette.paper} lineWidth={1} />
      <Line points={[[RAD, -0.9, 0], [RAD, 1.3, 0]]} color={palette.paper} lineWidth={1} />
      {p.process === "adiabatic" &&
        Array.from({ length: 12 }, (_, i) => (
          <group key={i}>
            <Line points={[[-RAD - 0.12, -0.9 + i * 0.18, 0], [-RAD - 0.02, -0.82 + i * 0.18, 0]]} color={plate.muted} lineWidth={1} />
            <Line points={[[RAD + 0.02, -0.9 + i * 0.18, 0], [RAD + 0.12, -0.82 + i * 0.18, 0]]} color={plate.muted} lineWidth={1} />
          </group>
        ))}
      {p.process === "adiabatic" && (
        <Label3D position={[0, -1.15, 0]} tone="muted">
          insulated: no heat in or out
        </Label3D>
      )}
      <group ref={pis}>
        <mesh>
          <cylinderGeometry args={[RAD * 0.98, RAD * 0.98, 0.06, 40]} />
          <meshBasicMaterial color={plate.faint} toneMapped={false} />
        </mesh>
        <Line points={ring(0.03)} color={palette.paper} lineWidth={1.5} />
        <Line points={[[0, 0.03, 0], [0, 0.6, 0]]} color={palette.paper} lineWidth={2} />
      </group>
      <instancedMesh ref={mols} args={[undefined, undefined, MOLS]} frustumCulled={false}>
        <sphereGeometry args={[0.025, 8, 6]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </instancedMesh>
      <group ref={heatIn} visible={false}>
        {[-0.2, 0, 0.2].map((x) => (
          <Line key={x} points={[[x, -1.35, 0], [x + 0.04, -1.2, 0], [x - 0.04, -1.1, 0], [x, -0.98, 0]]} color={palette.vermilion} lineWidth={2} />
        ))}
        <Label3D position={[0, -1.5, 0]} tone="accent">
          heat in
        </Label3D>
      </group>
      <group ref={heatOut} visible={false}>
        {[-0.2, 0, 0.2].map((x) => (
          <Line key={x} points={[[x, -0.98, 0], [x - 0.04, -1.1, 0], [x + 0.04, -1.2, 0], [x, -1.35, 0]]} color={palette.paper} lineWidth={2} />
        ))}
        <Label3D position={[0, -1.5, 0]} tone="fg">
          heat out
        </Label3D>
      </group>
    </group>
  );
}

function PVPlot({ p, live }: { p: PistonParams; live: PistonLive }) {
  const full = useMemo(() => Array.from({ length: 201 }, (_, i) => {
    const g = along(p, i / 200);
    return toPlot(g.V, g.P);
  }), [p]);
  const dot = useRef<THREE.Mesh>(null);
  const done = useRef<THREE.Line>(null);
  const area = useRef<THREE.Mesh>(null);
  const txt = useRef<HTMLDivElement>(null);
  const { doneLine, areaGeo } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(201 * 3), 3));
    const a = new THREE.BufferGeometry();
    a.setAttribute("position", new THREE.BufferAttribute(new Float32Array(200 * 6 * 3), 3));
    return { doneLine: Object.assign(new THREE.Line(g, new THREE.LineBasicMaterial({ color: palette.vermilion, toneMapped: false })), { frustumCulled: false }), areaGeo: a };
  }, []);
  useFrame(() => {
    const n = Math.max(1, Math.round(live.s * 200));
    const pos = done.current?.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const ap = area.current?.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos || !ap) return;
    for (let i = 0; i <= n; i++) pos.setXYZ(i, ...full[i]);
    pos.needsUpdate = true;
    done.current!.geometry.setDrawRange(0, n + 1);
    // Shade the area under the path so far: that is the work done by (or on) the gas.
    for (let i = 0; i < n; i++) {
      const [x0, y0] = full[i], [x1, y1] = full[i + 1];
      const quad = [x0, PY, 0, x1, PY, 0, x1, y1, 0, x0, PY, 0, x1, y1, 0, x0, y0, 0];
      for (let k = 0; k < 18; k++) ap.array[i * 18 + k] = quad[k];
    }
    ap.needsUpdate = true;
    area.current!.geometry.setDrawRange(0, n * 6);
    const g = along(p, live.s);
    dot.current?.position.set(...toPlot(g.V, g.P));
    if (txt.current) txt.current.textContent = `W = ${g.W.toFixed(0)} J`;
  });
  return (
    <group>
      <Line points={[[PX, PY + PH + 0.1, 0], [PX, PY, 0], [PX + PW + 0.1, PY, 0]]} color={plate.muted} lineWidth={1} />
      <Label3D position={[PX + PW + 0.2, PY - 0.15, 0]} tone="muted">
        V
      </Label3D>
      <Label3D position={[PX, PY + PH + 0.25, 0]} tone="muted">
        P
      </Label3D>
      <Line points={full} color={plate.muted} lineWidth={1} dashed dashSize={0.05} gapSize={0.04} />
      <mesh ref={area} geometry={areaGeo} frustumCulled={false /* rewritten every frame */}>
        <meshBasicMaterial color={palette.vermilion} transparent opacity={0.18} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <primitive ref={done} object={doneLine} />
      <mesh ref={dot}>
        <sphereGeometry args={[0.045, 12, 8]} />
        <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
      </mesh>
      <group position={[PX + PW * 0.55, PY + PH * 0.12, 0]}>
        <Html center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <div ref={txt} className="num whitespace-nowrap text-[11px] text-vermilion" />
        </Html>
      </group>
    </group>
  );
}

export function PistonWorld({ p, live, drive, holdHeat }: { p: PistonParams; live: PistonLive; drive?: (dt: number) => void; holdHeat?: boolean }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  return (
    <>
      <Cylinder p={p} live={live} holdHeat={holdHeat} />
      <PVPlot p={p} live={live} />
    </>
  );
}

export default function PistonScene(props: Parameters<typeof PistonWorld>[0] & { fill?: boolean }) {
  return (
    <SceneCanvas
      fill={props.fill}
      label="A gas in a cylinder under a piston, and its path on a pressure–volume diagram. The shaded area is the work done."
      camera={{ position: [0.4, 0.4, 5.6], fov: 40 }}
      target={[0.4, 0.1, 0]}
    >
      <PistonWorld {...props} />
    </SceneCanvas>
  );
}
