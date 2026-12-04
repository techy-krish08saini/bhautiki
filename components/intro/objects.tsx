"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { SceneHtml } from "@/components/scenes/SceneHtml";
import { FINAL_VIEW, cinema, motion, useIntro } from "@/lib/intro/store";

const SOFT = "#E8EDF5", AMBER = "#D8A66A", COSMIC = "#3A78A8", NEBULA = "#7254A6";

type Info = { id: string; title: string; text: string; chapter: string };

export const INFO: Record<string, Info> = {
  planets: { id: "planets", title: "Gravitation", text: "Every mass pulls every other: F = Gm₁m₂/r². That pull keeps planets on their orbits, and inner planets move faster.", chapter: "Class 11 · Gravitation" },
  wave: { id: "wave", title: "Electromagnetic waves", text: "A changing electric field makes a magnetic field and the other way round. Together they travel through empty space at c.", chapter: "Class 12 · Electromagnetic Waves" },
  bend: { id: "bend", title: "Light bends near mass", text: "Mass curves space-time, so light passing a heavy object bends. Around a black hole the bending is so strong it makes the bright ring you see.", chapter: "Beyond the syllabus · General relativity" },
  pendulum: { id: "pendulum", title: "Oscillations", text: "For small swings a pendulum's period is T = 2π√(L/g), the same whatever the amplitude.", chapter: "Class 11 · Oscillations" },
  interference: { id: "interference", title: "Wave optics", text: "Where crest meets crest the waves add; where crest meets trough they cancel. That is interference.", chapter: "Class 12 · Wave Optics" },
  field: { id: "field", title: "Electric field", text: "A charge fills the space around it with a field. A small test charge q placed there feels a force F = qE.", chapter: "Class 12 · Electric Charges and Fields" },
  emc2: { id: "emc2", title: "E = mc²", text: "Mass is a store of energy. The mass defect of a nucleus, times c², is the energy that binds it.", chapter: "Class 12 · Nuclei" },
  fma: { id: "fma", title: "F = ma", text: "A net force changes motion: the acceleration is the force divided by the mass.", chapter: "Class 11 · Laws of Motion" },
  vuat: { id: "vuat", title: "v = u + at", text: "With constant acceleration, velocity grows by a every second, starting from u.", chapter: "Class 11 · Motion in a Straight Line" },
};

/**
 * Where each object floats, as a point on screen in the final view (−1…1,
 * x right, y up), clear of the brand and the class cards. `m` is the place on
 * a narrow (portrait) screen; objects without one are left out there.
 */
const LAYOUT: { id: string; at: [number, number]; m?: [number, number]; order: number }[] = [
  { id: "planets", at: [-0.8, 0.56], m: [-0.62, 0.6], order: 0 },
  { id: "wave", at: [0.8, 0.58], m: [0.6, 0.62], order: 1 },
  { id: "emc2", at: [-0.44, 0.8], order: 2 },
  { id: "fma", at: [0.46, 0.8], order: 3 },
  { id: "bend", at: [-0.78, -0.12], order: 4 },
  { id: "pendulum", at: [0.88, -0.2], order: 5 },
  { id: "vuat", at: [-0.64, 0.24], order: 6 },
  { id: "interference", at: [-0.76, -0.62], order: 7 },
  { id: "field", at: [0.78, -0.6], order: 8 },
];

/** The world point that appears at screen position `ndc`, `depth` units in front of the final camera. */
/** Zoom out on screens narrower than 1.25 : 1, so the black hole's disk still fits across. */
export const frameZoom = (aspect: number) => Math.min(1, aspect / 1.25);

export function placeInFinalView(ndc: [number, number], depth: number, aspect: number) {
  const v = FINAL_VIEW;
  const cam = new THREE.PerspectiveCamera(v.fov, aspect, 0.1, 400);
  cam.zoom = frameZoom(aspect);
  cam.updateProjectionMatrix();
  cam.position.set(v.dist * Math.cos(v.elev) * Math.sin(v.azim), v.dist * Math.sin(v.elev), v.dist * Math.cos(v.elev) * Math.cos(v.azim));
  cam.lookAt(0, 0, 0);
  cam.rotateX(-v.tilt);
  cam.updateMatrixWorld();
  const dir = new THREE.Vector3(ndc[0], ndc[1], 0.5).unproject(cam).sub(cam.position).normalize();
  return cam.position.clone().addScaledVector(dir, depth);
}

const geo = (n: number) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  return g;
};
// Rewritten every frame, so never culled on a stale bounding sphere.
const dynLine = (n: number, color: string) => Object.assign(new THREE.Line(geo(n), new THREE.LineBasicMaterial({ color, transparent: true, toneMapped: false })), { frustumCulled: false });

function writeLine(l: THREE.Line, f: (i: number) => [number, number, number], n: number) {
  const a = l.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < n; i++) a.setXYZ(i, ...f(i));
  a.needsUpdate = true;
}

/** Per-object animation clock: runs faster while hovered, so the motion visibly changes. */
function useClock(id: string, faster = 2.6) {
  const t = useRef(0);
  const boost = useRef(1);
  useFrame((_, dt) => {
    const hov = useIntro.getState().hovered === id;
    boost.current += ((hov ? faster : 1) - boost.current) * Math.min(1, dt * 4);
    if (!motion.reduced) t.current += dt * boost.current;
  });
  return { t, boost };
}

// ---------------------------------------------------------------------------
// The objects
// ---------------------------------------------------------------------------

function Planets() {
  const { t } = useClock("planets", 3);
  const a = useRef<THREE.Mesh>(null);
  const b = useRef<THREE.Mesh>(null);
  useFrame(() => {
    // Kepler: ω ∝ r^−3/2, so the inner planet laps the outer one
    a.current?.position.set(Math.cos(t.current * 1.6) * 0.55, Math.sin(t.current * 1.6) * 0.55 * 0.45, 0);
    b.current?.position.set(Math.cos(t.current * 1.6 * 0.35 + 2) * 1.05, Math.sin(t.current * 1.6 * 0.35 + 2) * 1.05 * 0.45, 0);
  });
  const ring = (r: number) => Array.from({ length: 65 }, (_, i) => [Math.cos((i / 64) * Math.PI * 2) * r, Math.sin((i / 64) * Math.PI * 2) * r * 0.45, 0] as [number, number, number]);
  return (
    <>
      <mesh>
        <sphereGeometry args={[0.17, 24, 16]} />
        <meshBasicMaterial color={AMBER} toneMapped={false} />
      </mesh>
      <Line points={ring(0.55)} color={SOFT} lineWidth={1} transparent opacity={0.35} />
      <Line points={ring(1.05)} color={SOFT} lineWidth={1} transparent opacity={0.35} />
      <mesh ref={a}>
        <sphereGeometry args={[0.07, 16, 10]} />
        <meshBasicMaterial color={COSMIC} toneMapped={false} />
      </mesh>
      <mesh ref={b}>
        <sphereGeometry args={[0.1, 16, 10]} />
        <meshBasicMaterial color={SOFT} toneMapped={false} />
      </mesh>
    </>
  );
}

const WN = 90;
function Wave() {
  const { t, boost } = useClock("wave", 2.2);
  const { e, b } = useMemo(() => ({ e: dynLine(WN, SOFT), b: dynLine(WN, COSMIC) }), []);
  useEffect(() => () => {
    e.geometry.dispose();
    b.geometry.dispose();
    (e.material as THREE.Material).dispose();
    (b.material as THREE.Material).dispose();
  }, [e, b]);
  useFrame(() => {
    const k = 2 + boost.current * 0.6, amp = 0.28 + (boost.current - 1) * 0.06;
    const x = (i: number) => -1.2 + (2.4 * i) / (WN - 1);
    // E up and down, B side to side, in step
    writeLine(e, (i) => [x(i), amp * Math.sin(k * x(i) * Math.PI - t.current * 4), 0], WN);
    writeLine(b, (i) => [x(i), 0, amp * Math.sin(k * x(i) * Math.PI - t.current * 4)], WN);
  });
  return (
    <>
      <Line points={[[-1.25, 0, 0], [1.3, 0, 0]]} color={SOFT} lineWidth={1} transparent opacity={0.3} />
      <primitive object={e} />
      <primitive object={b} />
    </>
  );
}

const BN = 80;
function Bend() {
  const { boost } = useClock("bend", 2);
  const ray = useMemo(() => dynLine(BN, AMBER), []);
  useEffect(() => () => {
    ray.geometry.dispose();
    (ray.material as THREE.Material).dispose();
  }, [ray]);
  const grid = useMemo(() => {
    // A sheet of space-time, dipped under the mass
    const lines: [number, number, number][][] = [];
    const dip = (x: number, z: number) => -0.55 * Math.exp(-(x * x + z * z) * 2.2);
    for (let i = -4; i <= 4; i++) {
      lines.push(Array.from({ length: 33 }, (_, j) => { const x = -1.2 + (2.4 * j) / 32, z = i * 0.3; return [x, dip(x, z) - 0.35, z] as [number, number, number]; }));
      lines.push(Array.from({ length: 33 }, (_, j) => { const z = -1.2 + (2.4 * j) / 32, x = i * 0.3; return [x, dip(x, z) - 0.35, z] as [number, number, number]; }));
    }
    return lines;
  }, []);
  useFrame(() => {
    // A ray from the left passes above the mass and is deflected downwards; more on hover
    const alpha = 0.35 * boost.current;
    writeLine(ray, (i) => {
      const x = -1.3 + (2.6 * i) / (BN - 1);
      const s = 0.5 * (1 + x / Math.sqrt(x * x + 0.09)); // 0 → 1 across the mass
      return [x, 0.32 - Math.tan(alpha) * Math.max(0, x + 0.3) * s, 0];
    }, BN);
  });
  return (
    <>
      {grid.map((pts, i) => (
        <Line key={i} points={pts} color={NEBULA} lineWidth={1} transparent opacity={0.4} />
      ))}
      <mesh position={[0, -0.05, 0]}>
        <sphereGeometry args={[0.2, 24, 16]} />
        <meshBasicMaterial color="#0b0f1a" />
      </mesh>
      <primitive object={ray} />
    </>
  );
}

function Pendulum() {
  const { t, boost } = useClock("pendulum", 1.8);
  const arm = useRef<THREE.Group>(null);
  useFrame(() => {
    const amp = 0.35 + (boost.current - 1) * 0.25;
    if (arm.current) arm.current.rotation.z = amp * Math.cos(t.current * 2.2);
  });
  return (
    <group position={[0, 0.9, 0]}>
      <Line points={[[-0.4, 0, 0], [0.4, 0, 0]]} color={SOFT} lineWidth={1.5} transparent opacity={0.6} />
      <group ref={arm}>
        <Line points={[[0, 0, 0], [0, -1.5, 0]]} color={SOFT} lineWidth={1} transparent opacity={0.7} />
        <mesh position={[0, -1.55, 0]}>
          <sphereGeometry args={[0.13, 20, 14]} />
          <meshBasicMaterial color={AMBER} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

const RINGS = 7, RS = 40;
/** Two sets of circular wavefronts spreading from the two sources. */
function writeRings(lines: THREE.LineSegments, t: number, boost: number) {
  const a = lines.geometry.attributes.position as THREE.BufferAttribute;
  const lam = 0.16 / Math.sqrt(boost);
  let k = 0;
  for (const sx of [-0.35, 0.35])
    for (let m = 0; m < RINGS; m++) {
      const r = ((m + (t * 0.8) % 1) * lam) % (RINGS * lam);
      for (let i = 0; i < RS; i++) {
        const t0 = (i / RS) * Math.PI * 2, t1 = ((i + 1) / RS) * Math.PI * 2;
        a.setXYZ(k++, sx + r * Math.cos(t0), r * Math.sin(t0), 0);
        a.setXYZ(k++, sx + r * Math.cos(t1), r * Math.sin(t1), 0);
      }
    }
  a.needsUpdate = true;
}
function Interference() {
  const { t, boost } = useClock("interference", 1.8);
  const lines = useMemo(() => {
    const g = geo(RINGS * 2 * RS * 2);
    return Object.assign(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: COSMIC, transparent: true, opacity: 0.8, toneMapped: false })), { frustumCulled: false });
  }, []);
  useEffect(() => () => {
    lines.geometry.dispose();
    (lines.material as THREE.Material).dispose();
  }, [lines]);
  useFrame(() => writeRings(lines, t.current, boost.current));
  return (
    <>
      {[-0.35, 0.35].map((x) => (
        <mesh key={x} position={[x, 0, 0]}>
          <sphereGeometry args={[0.05, 12, 8]} />
          <meshBasicMaterial color={SOFT} toneMapped={false} />
        </mesh>
      ))}
      <primitive object={lines} />
    </>
  );
}

function Field() {
  const { t, boost } = useClock("field", 2.4);
  const spokes = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!spokes.current) return;
    spokes.current.rotation.z = t.current * 0.35;
    spokes.current.scale.setScalar(1 + (boost.current - 1) * 0.12 * (1 + Math.sin(t.current * 6)));
  });
  return (
    <>
      <mesh>
        <sphereGeometry args={[0.16, 24, 16]} />
        <meshBasicMaterial color={AMBER} toneMapped={false} />
      </mesh>
      <group ref={spokes}>
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          return (
            <group key={i}>
              <Line points={[[c * 0.28, s * 0.28, 0], [c * 1.05, s * 1.05, 0]]} color={SOFT} lineWidth={1} transparent opacity={0.6} />
              <Line points={[[c * 1.05 - (c * 0.12 - s * 0.07), s * 1.05 - (s * 0.12 + c * 0.07), 0], [c * 1.05, s * 1.05, 0], [c * 1.05 - (c * 0.12 + s * 0.07), s * 1.05 - (s * 0.12 - c * 0.07), 0]]} color={SOFT} lineWidth={1} transparent opacity={0.6} />
            </group>
          );
        })}
      </group>
    </>
  );
}

function Equation({ text }: { text: string }) {
  return (
    <SceneHtml center>
      <span className="whitespace-nowrap font-serif text-[22px] italic text-[#E8EDF5]/80">{text}</span>
    </SceneHtml>
  );
}

const BODY: Record<string, () => ReactNode> = {
  planets: () => <Planets />,
  wave: () => <Wave />,
  bend: () => <Bend />,
  pendulum: () => <Pendulum />,
  interference: () => <Interference />,
  field: () => <Field />,
  emc2: () => <Equation text="E = mc²" />,
  fma: () => <Equation text="F = ma" />,
  vuat: () => <Equation text="v = u + at" />,
};

// ---------------------------------------------------------------------------
// A floating object: appears in turn, bobs gently, glows and explains itself on hover
// ---------------------------------------------------------------------------

function setOpacity(m: THREE.ShaderMaterial, o: number) {
  m.uniforms.opacity.value = o;
}

/** A soft round glow (bright centre fading to nothing), shown behind an object on hover. */
const halo = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { opacity: { value: 0 }, uCol: { value: new THREE.Color(SOFT) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform float opacity; uniform vec3 uCol; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float g = exp(-d * d * 4.0) * (1.0 - smoothstep(0.8, 1.0, d)); gl_FragColor = vec4(uCol * g * opacity, g * opacity); }`,
});

function Floating({ id, position, order, scale }: { id: string; position: THREE.Vector3; order: number; scale: number }) {
  const g = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const card = useRef<THREE.Group>(null);
  const glowMat = useMemo(() => halo.clone(), []);
  useEffect(() => () => glowMat.dispose(), [glowMat]);
  const hoverAmt = useRef(0);
  const info = INFO[id];
  useFrame(({ clock, camera }, dt) => {
    const hov = useIntro.getState().hovered === id;
    // face the camera, so the flat drawings (rings, waves) are seen square-on
    g.current?.quaternion.copy(camera.quaternion);
    hoverAmt.current += ((hov ? 1 : 0) - hoverAmt.current) * Math.min(1, dt * 6);
    // appear one after another as the timeline raises `objects`
    const show = Math.min(1, Math.max(0, cinema.objects * 9 - order));
    const e = show * show * (3 - 2 * show);
    if (g.current) {
      g.current.position.copy(position);
      if (!motion.reduced) g.current.position.y += Math.sin(clock.elapsedTime * 0.6 + order * 1.7) * 0.18;
      g.current.scale.setScalar(scale * Math.max(0.0001, e) * (1 + 0.12 * hoverAmt.current));
      g.current.visible = show > 0.001;
    }
    setOpacity(glowMat, 0.5 * hoverAmt.current * e);
    if (card.current) card.current.visible = hoverAmt.current > 0.35 && show > 0.9;
  });
  return (
    <group ref={g}>
      <mesh ref={glow} material={glowMat}>
        <planeGeometry args={[3.6, 3.6]} />
      </mesh>
      {BODY[id]()}
      {/* invisible target for the pointer */}
      <mesh
        onPointerOver={(e) => {
          e.stopPropagation();
          useIntro.getState().setHovered(id);
          document.body.style.cursor = "help";
        }}
        onPointerOut={() => {
          if (useIntro.getState().hovered === id) useIntro.getState().setHovered(null);
          document.body.style.cursor = "";
        }}
      >
        <sphereGeometry args={[1.45, 12, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <group ref={card} position={[0, -1.7, 0]} visible={false}>
        <SceneHtml center>
          <div className="w-64 rounded-md border border-[#E8EDF5]/15 bg-[#081426]/75 p-4 text-left shadow-2xl backdrop-blur-md">
            <p className="font-mono text-[10px] tracking-[0.14em] text-[#D8A66A] uppercase">{info.chapter}</p>
            <p className="mt-1 font-serif text-[19px] leading-tight text-[#E8EDF5]">{info.title}</p>
            <p className="mt-2 text-[13px] leading-snug text-[#E8EDF5]/75">{info.text}</p>
          </div>
        </SceneHtml>
      </group>
    </group>
  );
}

/** Each object is placed for the final view, so it floats where intended on any screen shape. */
export function PhysicsObjects() {
  const size = useThree((s) => s.size);
  const aspect = size.width / Math.max(1, size.height);
  const narrow = aspect < 1;
  const placed = useMemo(
    () =>
      LAYOUT.filter((o) => !narrow || o.m).map((o) => ({
        ...o,
        position: placeInFinalView((narrow ? o.m : o.at) as [number, number], 18, aspect),
      })),
    [aspect, narrow],
  );
  const scale = narrow ? 0.75 : 1;
  return (
    <>
      {placed.map((o) => (
        <Floating key={o.id} id={o.id} position={o.position} order={o.order} scale={scale} />
      ))}
    </>
  );
}
