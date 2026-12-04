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
import { useDragOnPlane } from "@/components/scenes/useDrag";
import { image, isMirror, principalRays, signedF, type OpticsParams, type Segment } from "./model";

/** World units per cm. */
export const W = 0.07;
const APERTURE = 9; // cm, half-height of the lens or mirror
const XMIN = -75, XMAX = 75; // cm, where rays are cut off

export type OpticsLayers = { rays: boolean; extensions: boolean; pulses: boolean; marks: boolean };
export type RayMode = "principal" | "parallel";

const v3 = (p: [number, number]): [number, number, number] => [p[0] * W, p[1] * W, 0];

/** Cut a segment to the workspace so long rays don't run off forever. */
function clip(s: Segment): Segment {
  const [ax, ay] = s.a, [bx, by] = s.b;
  const t = (x: number) => (x - ax) / (bx - ax || 1e-9);
  let tb = 1;
  if (bx > XMAX) tb = Math.min(tb, t(XMAX));
  if (bx < XMIN) tb = Math.min(tb, t(XMIN));
  return { ...s, b: [ax + (bx - ax) * tb, ay + (by - ay) * tb] };
}

/** A beam of rays parallel to the axis, refracted or reflected through (or away from) the focus. */
function parallelBeam(p: OpticsParams): Segment[][] {
  const f = signedF(p);
  const mirror = isMirror(p.element);
  const sx = mirror ? -1 : 1;
  return [-6, -4, -2, 2, 4, 6].map((y) => {
    const hit: [number, number] = [0, y];
    let d: [number, number] = [f, -y];
    if (Math.sign(d[0]) !== sx) d = [-d[0], -d[1]];
    const len = 90 / Math.hypot(d[0], d[1]);
    const segs: Segment[] = [
      { a: [XMIN, y], b: hit, virtual: false },
      { a: hit, b: [d[0] * len, y + d[1] * len], virtual: false },
    ];
    // Diverging rays appear to come from the focus: dashed back to it.
    const diverging = mirror ? f > 0 : f < 0;
    if (diverging) segs.push({ a: hit, b: [f, 0], virtual: true });
    return segs;
  });
}

function Lens({ p }: { p: OpticsParams }) {
  const convex = p.element === "convex-lens";
  const { geo, outline } = useMemo(() => {
    // Half-thickness along the axis at height r (cm). Shape only; the optics use the thin-lens formula.
    const t = (r: number) => (convex ? 1.4 - (r * r) / (2 * 34) : 0.35 + (r * r) / (2 * 34));
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) prof.push(new THREE.Vector2((APERTURE * i) / 24 * W, t((APERTURE * i) / 24) * W));
    for (let i = 24; i >= 0; i--) prof.push(new THREE.Vector2((APERTURE * i) / 24 * W, -t((APERTURE * i) / 24) * W));
    const g = new THREE.LatheGeometry(prof, 64);
    g.rotateZ(-Math.PI / 2); // lathe axis Y → optical axis X
    const o: [number, number, number][] = [];
    for (let i = -24; i <= 24; i++) o.push([t((APERTURE * Math.abs(i)) / 24) * W, ((APERTURE * i) / 24) * W, 0]);
    for (let i = 24; i >= -24; i--) o.push([-t((APERTURE * Math.abs(i)) / 24) * W, ((APERTURE * i) / 24) * W, 0]);
    return { geo: g, outline: o };
  }, [convex]);
  return (
    <>
      <mesh geometry={geo}>
        <meshBasicMaterial color={palette.paper} transparent opacity={0.1} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <Line points={outline} color={palette.paper} lineWidth={1.25} />
    </>
  );
}

function Mirror({ p }: { p: OpticsParams }) {
  const R = 2 * p.f;
  const concave = p.element === "concave-mirror";
  const { geo, arc, hatch } = useMemo(() => {
    // Surface x(y) for a sphere of radius R: concave edges curve toward the object (−x).
    const x = (y: number) => (concave ? -1 : 1) * (R - Math.sqrt(Math.max(0, R * R - y * y)));
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
      const y = (APERTURE * i) / 24;
      prof.push(new THREE.Vector2(y * W, x(y) * W));
    }
    const g = new THREE.LatheGeometry(prof, 64);
    g.rotateZ(-Math.PI / 2);
    g.scale(-1, 1, 1);
    const arc: [number, number, number][] = [];
    const hatch: [number, number, number][][] = [];
    for (let i = -24; i <= 24; i++) {
      const y = (APERTURE * i) / 24;
      arc.push([x(y) * W, y * W, 0]);
      if (i % 3 === 0) hatch.push([[x(y) * W, y * W, 0], [(x(y) + 0.9) * W, (y - 0.9) * W, 0]]);
    }
    return { geo: g, arc, hatch };
  }, [R, concave]);
  return (
    <>
      <mesh geometry={geo}>
        <meshBasicMaterial color={palette.paper} transparent opacity={0.12} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <Line points={arc} color={palette.paper} lineWidth={2} />
      {hatch.map((h, i) => (
        <Line key={i} points={h} color={plate.muted} lineWidth={1} />
      ))}
    </>
  );
}

function Marks({ p }: { p: OpticsParams }) {
  const f = signedF(p);
  const mirror = isMirror(p.element);
  const pts = mirror
    ? [
        { x: f, l: "F" },
        { x: 2 * f, l: "C" },
      ]
    : [
        { x: -Math.abs(f), l: "F" },
        { x: Math.abs(f), l: "F′" },
        { x: -2 * Math.abs(f), l: "2F" },
        { x: 2 * Math.abs(f), l: "2F′" },
      ];
  return (
    <>
      {pts.map((m) => (
        <group key={m.l} position={[m.x * W, 0, 0]}>
          <mesh>
            <sphereGeometry args={[0.035, 12, 8]} />
            <meshBasicMaterial color={plate.muted} toneMapped={false} />
          </mesh>
          <Label3D position={[0, -0.28, 0]} tone="muted">
            {m.l}
          </Label3D>
        </group>
      ))}
    </>
  );
}

/** Dots of light running along each ray path, for play / slow motion. */
function Pulses({ paths, clock }: { paths: [number, number][][]; clock: { t: number } }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const lens = useMemo(
    () =>
      paths.map((pts) => {
        const cum = [0];
        for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        return cum;
      }),
    [paths],
  );
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    let n = 0;
    paths.forEach((pts, r) => {
      const cum = lens[r];
      const total = cum[cum.length - 1];
      if (total <= 0) return;
      for (let k = 0; k < 3; k++) {
        const s = ((clock.t * 30 + (k * total) / 3) % total + total) % total; // 30 cm/s
        let i = 1;
        while (i < cum.length - 1 && cum[i] < s) i++;
        const a = pts[i - 1], b = pts[i];
        const u = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
        obj.position.set((a[0] + (b[0] - a[0]) * u) * W, (a[1] + (b[1] - a[1]) * u) * W, 0);
        obj.updateMatrix();
        m.setMatrixAt(n++, obj.matrix);
      }
    });
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, Math.max(1, paths.length * 3)]} key={paths.length} frustumCulled={false}>
      <sphereGeometry args={[0.045, 10, 6]} />
      <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
    </instancedMesh>
  );
}

export function OpticsWorld({
  p,
  layers,
  mode = "principal",
  clock,
  onMoveObject,
  drive,
}: {
  p: OpticsParams;
  layers: OpticsLayers;
  mode?: RayMode;
  clock: { t: number };
  onMoveObject?: (u: number) => void;
  drive?: (dt: number) => void;
}) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const img = image(p);
  const rays = useMemo(() => (mode === "parallel" ? parallelBeam(p) : principalRays(p)).map((r) => r.map(clip)), [p, mode]);
  const paths = useMemo(() => rays.map((r) => r.filter((s) => !s.virtual).flatMap((s, i) => (i === 0 ? [s.a, s.b] : [s.b]))), [rays]);
  const drag = useDragOnPlane({
    normal: [0, 0, 1],
    onDrag: (pt) => onMoveObject?.(Math.round(Math.min(70, Math.max(3, -pt.x / W)) * 2) / 2),
  });
  const showImage = mode === "principal" && !img.atInfinity && Math.abs(img.v) < 80 && Math.abs(img.hImage) < 20;
  // Frame what matters: the object, the image, and the focal points on both sides.
  const F = Math.abs(signedF(p));
  const xs = [-p.u, -2 * F, 2 * F, ...(showImage ? [img.v] : [])];
  const ys = [p.h, APERTURE, ...(showImage ? [Math.abs(img.hImage)] : [])];
  const xLo = Math.max(XMIN, Math.min(...xs) - 6), xHi = Math.min(XMAX, Math.max(...xs) + 6);
  const yHi = Math.max(...ys) + 3;

  return (
    <>
      <FitView box={{ min: [xLo * W, -yHi * W, 0], max: [xHi * W, yHi * W, 0] }} margin={1.08} />
      <Line points={[[XMIN * W, 0, 0], [XMAX * W, 0, 0]]} color={plate.rule} lineWidth={1} />
      {isMirror(p.element) ? <Mirror p={p} /> : <Lens p={p} />}
      {layers.marks && <Marks p={p} />}

      {layers.rays &&
        rays.flatMap((r, i) =>
          r
            .filter((s) => !s.virtual || layers.extensions)
            .map((s, j) =>
              s.virtual ? (
                <Line key={`${i}-${j}`} points={[v3(s.a), v3(s.b)]} color={plate.muted} lineWidth={1} dashed dashSize={0.08} gapSize={0.07} />
              ) : (
                <Line key={`${i}-${j}`} points={[v3(s.a), v3(s.b)]} color={palette.paper} lineWidth={1.25} transparent opacity={0.85} />
              ),
            ),
        )}
      {layers.pulses && <Pulses paths={paths} clock={clock} />}

      {mode === "principal" && (
        <group>
          <VectorArrow quantity="position" from={[-p.u * W, 0, 0]} vec={[0, p.h * W, 0]} thickness={1.4} />
          {onMoveObject && (
            <mesh position={[-p.u * W, (p.h * W) / 2, 0]} {...drag}>
              <boxGeometry args={[0.35, Math.max(0.4, p.h * W + 0.2), 0.3]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          )}
          <Label3D position={[-p.u * W, -0.3, 0]} tone="fg">
            object
          </Label3D>
        </group>
      )}
      {showImage && (
        <group>
          <VectorArrow quantity="force" component={!img.real} from={[img.v * W, 0, 0]} vec={[0, img.hImage * W, 0]} thickness={1.4} />
          <Label3D position={[img.v * W, img.hImage * W + Math.sign(img.hImage) * 0.3, 0]} tone="accent">
            {img.real ? "real image" : "virtual image"}
          </Label3D>
        </group>
      )}
    </>
  );
}

export default function OpticsScene(props: Parameters<typeof OpticsWorld>[0] & { fill?: boolean }) {
  return (
    <SceneCanvas
      fill={props.fill}
      label="A ray diagram: an object, a lens or mirror, the principal rays and the image they form."
      camera={{ position: [0.8, 0.6, 9], fov: 36 }}
      target={[0, 0, 0]}
      fallback={<OpticsFallback p={props.p} />}
    >
      <OpticsWorld {...props} />
    </SceneCanvas>
  );
}

/** 2D fallback: the same ray diagram in SVG. */
function OpticsFallback({ p }: { p: OpticsParams }) {
  const rays = principalRays(p).map((r) => r.map(clip));
  const img = image(p);
  const X = (x: number) => 300 + x * 3.8, Y = (y: number) => 150 - y * 6;
  return (
    <svg viewBox="0 0 600 300" className="h-full w-full" aria-hidden>
      <line x1="0" y1="150" x2="600" y2="150" stroke="var(--plate-rule)" />
      <line x1="300" y1={Y(APERTURE)} x2="300" y2={Y(-APERTURE)} stroke="var(--paper)" strokeWidth="2" />
      {rays.flat().map((s, i) => (
        <line key={i} x1={X(s.a[0])} y1={Y(s.a[1])} x2={X(s.b[0])} y2={Y(s.b[1])} stroke={s.virtual ? "var(--plate-muted)" : "var(--paper)"} strokeDasharray={s.virtual ? "4 4" : undefined} />
      ))}
      <line x1={X(-p.u)} y1="150" x2={X(-p.u)} y2={Y(p.h)} stroke="var(--paper)" strokeWidth="3" />
      {!img.atInfinity && <line x1={X(img.v)} y1="150" x2={X(img.v)} y2={Y(img.hImage)} stroke="var(--vermilion)" strokeWidth="3" strokeDasharray={img.real ? undefined : "5 4"} />}
    </svg>
  );
}
