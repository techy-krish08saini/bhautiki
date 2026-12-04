"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { palette } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { VectorArrow } from "@/components/scenes/VectorArrow";
import { Label3D } from "@/components/scenes/Label3D";
import { FloorGrid } from "@/components/scenes/Axes";
import { useDragOnPlane } from "@/components/scenes/useDrag";
import { sphereDirections, traceFieldLine, type Charge } from "@/lib/physics/field";
import { fieldAt, magnitude, type PointCharge, type Sphere } from "./model";

/** World units per cm. The workspace is ±10 cm. */
export const W = 0.35;
const LIMIT = 9.5; // cm
const MAX_STEPS = 320;
const UP = new THREE.Vector3(0, 1, 0);

export type FieldLayers = { lines: boolean; lines3d: boolean; vectors: boolean; gauss: boolean; probe: boolean };
export type Probe = { x: number; z: number };

const clampCm = (v: number) => Math.max(-LIMIT, Math.min(LIMIT, v));

/** Field lines start on positive charges (or end on negative ones), about 6 per nC in the plane. */
function useFieldLines(charges: PointCharge[], in3d: boolean) {
  return useMemo(() => {
    const cs: Charge[] = charges.map((c) => ({ x: c.x, y: c.y, z: c.z, q: c.q }));
    const pos = charges.filter((c) => c.q > 0).reduce((a, c) => a + c.q, 0);
    const neg = -charges.filter((c) => c.q < 0).reduce((a, c) => a + c.q, 0);
    // Seed from whichever sign has more charge, so every line has somewhere to start.
    const fromPositive = pos >= neg;
    const sources = charges.filter((c) => (fromPositive ? c.q > 0 : c.q < 0));
    const field = fromPositive ? cs : cs.map((c) => ({ ...c, q: -c.q })); // trace backward along E from − charges
    const segs: number[] = [];
    const heads: { p: THREE.Vector3; d: THREE.Vector3 }[] = [];
    const buf = new Float32Array(MAX_STEPS * 3);
    for (const s of sources) {
      const n = Math.min(in3d ? 40 : 18, Math.round(Math.abs(s.q) * (in3d ? 10 : 6)));
      const dirs = in3d
        ? sphereDirections(n)
        : Array.from({ length: n }, (_, i) => {
            const a = ((i + 0.5) / n) * Math.PI * 2;
            return [Math.cos(a), 0, Math.sin(a)] as [number, number, number];
          });
      for (const d of dirs) {
        const k = traceFieldLine(field, [s.x + d[0] * 0.35, s.y + d[1] * 0.35, s.z + d[2] * 0.35], buf, 0, {
          ds: 0.15,
          maxSteps: MAX_STEPS,
          bound: 16,
          stopR: 0.3,
        });
        for (let i = 0; i + 1 < k; i++) {
          segs.push(buf[i * 3] * W, buf[i * 3 + 1] * W, buf[i * 3 + 2] * W, buf[i * 3 + 3] * W, buf[i * 3 + 4] * W, buf[i * 3 + 5] * W);
        }
        const m = Math.min(k - 2, 14);
        if (m > 1) {
          const p = new THREE.Vector3(buf[m * 3], buf[m * 3 + 1], buf[m * 3 + 2]).multiplyScalar(W);
          const q = new THREE.Vector3(buf[m * 3 + 3], buf[m * 3 + 4], buf[m * 3 + 5]).multiplyScalar(W);
          const dir = q.sub(p).normalize();
          heads.push({ p, d: fromPositive ? dir : dir.negate() }); // arrows always point along E
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
    return { geo, heads };
  }, [charges, in3d]);
}

function Heads({ heads, scale = 0.07, color = palette.paper, opacity = 0.9 }: { heads: { p: THREE.Vector3; d: THREE.Vector3 }[]; scale?: number; color?: string; opacity?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    heads.forEach((h, i) => {
      obj.position.copy(h.p);
      obj.quaternion.setFromUnitVectors(UP, h.d);
      obj.scale.set(scale * 0.45, scale, scale * 0.45);
      obj.updateMatrix();
      m.setMatrixAt(i, obj.matrix);
    });
    m.count = heads.length;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, Math.max(1, heads.length)]} key={heads.length} frustumCulled={false}>
      <coneGeometry args={[1, 1, 8]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} />
    </instancedMesh>
  );
}

/** Arrows on a grid in the plane. Length grows with log |E|, so both strong and weak regions show. */
function VectorGrid({ charges }: { charges: PointCharge[] }) {
  const { geo, heads } = useMemo(() => {
    const segs: number[] = [];
    const heads: { p: THREE.Vector3; d: THREE.Vector3 }[] = [];
    const E: [number, number, number] = [0, 0, 0];
    for (let x = -9; x <= 9.01; x += 1.5) {
      for (let z = -9; z <= 9.01; z += 1.5) {
        if (charges.some((c) => Math.hypot(c.x - x, c.z - z) < 1.2)) continue;
        fieldAt(charges, [x, 0, z], E);
        const m = magnitude(E);
        if (m < 1) continue;
        const len = 0.08 + 0.3 * Math.min(1, Math.max(0, Math.log10(m / 1e3) / 3));
        const d = new THREE.Vector3(E[0], E[1], E[2]).divideScalar(m);
        const a = new THREE.Vector3(x * W, 0.01, z * W).addScaledVector(d, -len / 2);
        const b = a.clone().addScaledVector(d, len);
        segs.push(a.x, a.y, a.z, b.x, b.y, b.z);
        heads.push({ p: b, d });
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
    return { geo: g, heads };
  }, [charges]);
  return (
    <>
      <lineSegments geometry={geo}>
        <lineBasicMaterial color={palette.cobalt} transparent opacity={0.8} toneMapped={false} />
      </lineSegments>
      <Heads heads={heads} scale={0.06} color={palette.cobalt} />
    </>
  );
}

function ChargeMesh({
  c,
  selected,
  onSelect,
  onMove,
}: {
  c: PointCharge;
  selected: boolean;
  onSelect?: (id: string) => void;
  onMove?: (id: string, x: number, z: number) => void;
}) {
  const drag = useDragOnPlane({
    normal: [0, 1, 0],
    onStart: () => onSelect?.(c.id),
    onDrag: (p) => onMove?.(c.id, Math.round(clampCm(p.x / W) * 4) / 4, Math.round(clampCm(p.z / W) * 4) / 4),
  });
  const r = 0.14 + 0.03 * Math.min(5, Math.abs(c.q));
  return (
    <group position={[c.x * W, c.y * W, c.z * W]}>
      <mesh {...(onMove ? drag : {})}>
        <sphereGeometry args={[r, 32, 16]} />
        <meshBasicMaterial color={c.q > 0 ? palette.vermilion : palette.paper} toneMapped={false} />
      </mesh>
      {selected && (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r + 0.1, 0.012, 8, 40]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
      )}
      <Label3D position={[0, r + 0.25, 0]} tone={c.q > 0 ? "accent" : "fg"}>
        {c.q > 0 ? "+" : "−"}
        {Math.abs(c.q)} nC
      </Label3D>
    </group>
  );
}

function GaussSphere({ s, onMove, flux }: { s: Sphere; onMove?: (x: number, z: number) => void; flux?: string }) {
  const drag = useDragOnPlane({
    normal: [0, 1, 0],
    onDrag: (p) => onMove?.(Math.round(clampCm(p.x / W - s.r) * 4) / 4, Math.round(clampCm(p.z / W) * 4) / 4),
  });
  return (
    <group position={[s.x * W, s.y * W, s.z * W]}>
      <mesh>
        <sphereGeometry args={[s.r * W, 32, 16]} />
        <meshBasicMaterial color={palette.paper} wireframe transparent opacity={0.16} toneMapped={false} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[s.r * W, 0.008, 6, 96]} />
        <meshBasicMaterial color={palette.paper} transparent opacity={0.7} toneMapped={false} />
      </mesh>
      {onMove && (
        <group position={[s.r * W, 0, 0]}>
          <mesh {...drag}>
            <sphereGeometry args={[0.22, 12, 8]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.12, 0.12, 0.12]} />
            <meshBasicMaterial color={palette.paper} toneMapped={false} />
          </mesh>
        </group>
      )}
      {flux && (
        <Label3D position={[0, s.r * W + 0.3, 0]} tone="fg">
          {flux}
        </Label3D>
      )}
    </group>
  );
}

function ProbeMarker({
  charges,
  probe,
  onMove,
}: {
  charges: PointCharge[];
  probe: Probe;
  onMove?: (x: number, z: number) => void;
}) {
  const g = useRef<THREE.Group>(null);
  const drag = useDragOnPlane({
    normal: [0, 1, 0],
    onDrag: (p) => onMove?.(clampCm(p.x / W), clampCm(p.z / W)),
  });
  const E: [number, number, number] = [0, 0, 0];
  useFrame(() => g.current?.position.set(probe.x * W, 0, probe.z * W));
  return (
    <>
      <group ref={g}>
        <mesh {...(onMove ? drag : {})}>
          <sphereGeometry args={[0.22, 12, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.08, 0.015, 8, 24]} />
          <meshBasicMaterial color={palette.paper} toneMapped={false} />
        </mesh>
      </group>
      <VectorArrow
        quantity="force"
        scale={1}
        label="E"
        get={() => {
          fieldAt(charges, [probe.x, 0, probe.z], E);
          const m = magnitude(E);
          if (m < 1) return null;
          const len = 0.25 + 0.6 * Math.min(1, Math.max(0, Math.log10(m / 1e3) / 3));
          return { from: [probe.x * W, 0, probe.z * W], vec: [(E[0] / m) * len, (E[1] / m) * len, (E[2] / m) * len] };
        }}
      />
    </>
  );
}

export function FieldWorld({
  charges,
  layers,
  gauss,
  probe,
  selected,
  flux,
  onSelect,
  onMoveCharge,
  onMoveGauss,
  onMoveProbe,
  drive,
}: {
  charges: PointCharge[];
  layers: FieldLayers;
  gauss?: Sphere | null;
  probe?: Probe;
  selected?: string | null;
  flux?: string;
  onSelect?: (id: string) => void;
  onMoveCharge?: (id: string, x: number, z: number) => void;
  onMoveGauss?: (x: number, z: number) => void;
  onMoveProbe?: (x: number, z: number) => void;
  drive?: (dt: number) => void;
}) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const lines = useFieldLines(charges, layers.lines3d);
  return (
    <>
      <FloorGrid size={20} step={2} scale={W} y={-0.002} />
      <Label3D position={[LIMIT * W + 0.2, 0, LIMIT * W + 0.2]} tone="muted">
        2 cm grid
      </Label3D>
      {layers.lines && (
        <>
          <lineSegments geometry={lines.geo}>
            <lineBasicMaterial color={palette.paper} transparent opacity={0.55} toneMapped={false} />
          </lineSegments>
          <Heads heads={lines.heads} />
        </>
      )}
      {layers.vectors && <VectorGrid charges={charges} />}
      {charges.map((c) => (
        <ChargeMesh key={c.id} c={c} selected={c.id === selected} onSelect={onSelect} onMove={onMoveCharge} />
      ))}
      {layers.gauss && gauss && <GaussSphere s={gauss} onMove={onMoveGauss} flux={flux} />}
      {layers.probe && probe && <ProbeMarker charges={charges} probe={probe} onMove={onMoveProbe} />}
    </>
  );
}

export default function FieldScene(props: Parameters<typeof FieldWorld>[0] & { fill?: boolean }) {
  return (
    <SceneCanvas
      fill={props.fill}
      label="Point charges on a plane with their electric field lines. Lines leave positive charges and end on negative ones."
      camera={{ position: [0, 7.5, 6.5], fov: 38 }}
      target={[0, 0, 0]}
    >
      <FieldWorld {...props} />
    </SceneCanvas>
  );
}
