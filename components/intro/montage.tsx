"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { traceFieldLine, type Charge } from "@/lib/physics/field";
import { wavelengthColor } from "@/lib/physics/light";
import { detectTier } from "@/lib/perf";
import { VectorArrow } from "@/components/scenes/VectorArrow";
import { Label3D } from "@/components/scenes/Label3D";
import { cinema, motion } from "@/lib/intro/store";

/**
 * The journey after the dive into the black hole: seven topics from both
 * classes. A cloud of glowing particles carries the eye from one to the next:
 * each topic is a "formation" the particles hold (and move within), and
 * between topics they flow from one formation into the next.
 *
 * cinema.journey runs 0 → 7: the whole part is the topic, the fraction how far
 * through it. In the last quarter of each topic the particles move on.
 */

const SOFT = "#E8EDF5", AMBER = "#D8A66A", COSMIC = "#3A78A8", NEBULA = "#7254A6";
type V3 = [number, number, number];
type Cam = { dist: number; elev: number; az0: number; az1: number; y: number };

export const MONTAGE: { word: string; tag: string; caption: string; cam: Cam }[] = [
  { word: "Atoms", tag: "Class XII", caption: "Electrons keep to allowed orbits: Eₙ = −13.6/n² eV", cam: { dist: 5.4, elev: 0.28, az0: -0.45, az1: 0.1, y: 0 } },
  { word: "Nuclei", tag: "Class XII", caption: "Split a heavy nucleus and mass becomes energy: E = Δm c²", cam: { dist: 6.2, elev: 0.12, az0: 0.1, az1: 0.45, y: 0 } },
  { word: "Light", tag: "Class XII · Electromagnetic waves", caption: "Electric and magnetic fields, travelling together at c", cam: { dist: 6.4, elev: 0.38, az0: 0.55, az1: 0.9, y: 0 } },
  { word: "Optics", tag: "Class XII · Ray optics", caption: "A prism bends each colour by a different amount", cam: { dist: 6.2, elev: 0.06, az0: 0.12, az1: -0.12, y: -0.2 } },
  { word: "Magnetism", tag: "Class XII", caption: "Field lines leave the north pole and loop back to the south", cam: { dist: 6.6, elev: 0.14, az0: -0.2, az1: 0.2, y: 0 } },
  { word: "Gravitation", tag: "Class XI", caption: "Gravity holds a hundred billion suns together", cam: { dist: 6.8, elev: 0.75, az0: 0.3, az1: 0.75, y: 0 } },
  { word: "Circular motion", tag: "Class XI · Laws of motion", caption: "A banked road supplies the turn: tan θ = v²/rg", cam: { dist: 5.8, elev: 0.5, az0: 0.8, az1: 1.25, y: -0.1 } },
];

const e3 = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** When the particles start leaving a topic for the next (fraction of the topic). */
export const LEAVE = 0.74;

/** Camera for any point of the journey: each topic turns slowly; between topics the camera glides to the next. */
export function journeyCamera(J: number, out: THREE.Vector3) {
  const i = Math.min(MONTAGE.length - 1, Math.floor(J));
  const f = Math.min(1, J - i);
  const pose = (c: Cam, s: number) => {
    const d = c.dist * (1.08 - 0.12 * s), a = c.az0 + (c.az1 - c.az0) * s, el = c.elev;
    return { pos: new THREE.Vector3(d * Math.cos(el) * Math.sin(a), c.y + d * Math.sin(el), d * Math.cos(el) * Math.cos(a)), y: c.y };
  };
  const now = pose(MONTAGE[i].cam, f);
  const next = MONTAGE[i + 1];
  if (!next || f < LEAVE) {
    out.copy(now.pos);
    return now.y;
  }
  const b = e3((f - LEAVE) / (1 - LEAVE));
  const to = pose(next.cam, 0);
  out.copy(now.pos).lerp(to.pos, b);
  return now.y + (to.y - now.y) * b;
}

// ---------------------------------------------------------------------------
// Particles
// ---------------------------------------------------------------------------

const TIER = typeof window === "undefined" ? "high" : detectTier();
const N = TIER === "low" ? 900 : 1600;

function rng(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Per-particle random numbers, fixed for the whole journey. */
const R = (() => {
  const r = rng(77);
  const a = Array.from({ length: 4 }, () => new Float32Array(N));
  for (let k = 0; k < N; k++) for (const x of a) x[k] = r();
  return a;
})();

const C = {
  soft: new THREE.Color(SOFT),
  amber: new THREE.Color(AMBER),
  cosmic: new THREE.Color(COSMIC),
  nebula: new THREE.Color(NEBULA),
};
const RAINBOW = Array.from({ length: N }, (_, k) => new THREE.Color(wavelengthColor(690 - 290 * R[1][k])));

/** A formation writes particle k's position, colour and brightness at journey-clock t, fraction f through its topic. */
type Out = { p: THREE.Vector3; c: THREE.Color; a: number };
type Formation = (k: number, t: number, f: number, o: Out) => void;

const ORBITS = [0, 1, 2].map((i) => {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.15, 0.35 * i, (i * Math.PI) / 3));
  return { u: new THREE.Vector3(1, 0, 0).applyMatrix4(m), v: new THREE.Vector3(0, 1, 0).applyMatrix4(m), m };
});

/** A point in a ball of radius r from three of the particle's random numbers. */
function ball(k: number, r: number, o: THREE.Vector3) {
  const rr = r * Math.cbrt(R[1][k]), z = 2 * R[2][k] - 1, ph = 2 * Math.PI * R[3][k], s = Math.sqrt(1 - z * z);
  return o.set(rr * s * Math.cos(ph), rr * z, rr * s * Math.sin(ph));
}

const atom: Formation = (k, t, _f, o) => {
  if (k < N * 0.82) {
    // electrons on three tilted orbits, each trailing light like a comet
    const orb = ORBITS[k % 3], u = R[0][k];
    const th = t * 2.3 + (k % 3) * 2.1 - u * u * 3.2;
    o.p.copy(orb.u).multiplyScalar(Math.cos(th) * 1.8).addScaledVector(orb.v, Math.sin(th) * 1.8);
    o.p.x += (R[1][k] - 0.5) * 0.04;
    o.c.copy(C.soft).lerp(C.cosmic, u);
    o.a = 1 - u * 0.85;
  } else {
    ball(k, 0.34, o.p);
    o.c.copy(R[3][k] > 0.5 ? C.amber : C.soft);
    o.a = 0.9;
  }
};

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();
const nucleus: Formation = (k, t, f, o) => {
  // a heavy nucleus turns, wobbles, then splits in two; sparks carry off the energy
  ball(k, 0.95, o.p).applyAxisAngle(Y_AXIS, t * 0.5);
  const s = e3((f - 0.28) / 0.34);
  if (R[0][k] < 0.17) {
    tmp.copy(o.p).normalize();
    o.p.copy(tmp).multiplyScalar(0.95 + s * s * (1.5 + 24 * R[0][k]));
    o.c.copy(C.soft).lerp(C.amber, s);
    o.a = 1 - 0.5 * s;
    return;
  }
  const side = o.p.x >= 0 ? 1 : -1;
  o.p.multiplyScalar(1 - 0.3 * s);
  o.p.x += side * 1.4 * s;
  o.c.copy(R[3][k] > 0.5 ? C.amber : C.soft);
  o.a = 0.95;
};

const wave: Formation = (k, t, _f, o) => {
  // electric field up and down, magnetic field side to side, in step, moving along x
  const x = -3.3 + 6.6 * R[0][k];
  const ph = 2.1 * x - t * 5;
  const amp = 0.95;
  const j = (R[1][k] - 0.5) * 0.05;
  if (k % 10 === 9) {
    o.p.set(x, j, j);
    o.c.copy(C.soft);
    o.a = 0.25;
  } else if (k % 2 === 0) {
    o.p.set(x, amp * Math.sin(ph) + j, j);
    o.c.copy(C.soft);
    o.a = 0.95;
  } else {
    o.p.set(x, j, amp * Math.sin(ph) + j);
    o.c.copy(C.cosmic);
    o.a = 0.95;
  }
};

const PRISM_IN: V3 = [-0.36, -0.04, 0], PRISM_OUT: V3 = [0.34, 0.02, 0];
const prism: Formation = (k, t, _f, o) => {
  // white light flows in from the left; inside the glass it splits; colours fan out, violet bent most
  const p = (R[0][k] + t * 0.55) % 1;
  const c = R[1][k];
  const j = (R[2][k] - 0.5) * 0.06;
  if (p < 0.45) {
    const u = p / 0.45;
    o.p.set(-3.4 + (PRISM_IN[0] + 3.4) * u, -0.62 + (PRISM_IN[1] + 0.62) * u + j, j);
    o.c.copy(C.soft);
    o.a = 0.9;
  } else if (p < 0.55) {
    const u = (p - 0.45) / 0.1;
    o.p.set(PRISM_IN[0] + (PRISM_OUT[0] - PRISM_IN[0]) * u, PRISM_IN[1] + (PRISM_OUT[1] - PRISM_IN[1]) * u + j * (1 + c), j);
    o.c.copy(C.soft).lerp(RAINBOW[k], u);
    o.a = 0.9;
  } else {
    const u = (p - 0.55) / 0.45, ang = -0.12 - 0.5 * c;
    o.p.set(PRISM_OUT[0] + Math.cos(ang) * 3 * u, PRISM_OUT[1] + Math.sin(ang) * 3 * u + j, j);
    o.c.copy(RAINBOW[k]);
    o.a = 1 - u * 0.4;
  }
};

/** Field lines of a bar magnet (two poles close together), traced once. */
const MAGNET_LINES = (() => {
  const poles: Charge[] = [{ x: 0.7, y: 0, z: 0, q: 1 }, { x: -0.7, y: 0, z: 0, q: -1 }];
  const buf = new Float32Array(500 * 3);
  const lines: { pts: Float32Array; len: Float32Array; n: number }[] = [];
  for (let i = 0; i < 22; i++) {
    const a = ((i + 0.5) / 22) * Math.PI * 2;
    const n = traceFieldLine(poles, [0.7 + Math.cos(a) * 0.14, Math.sin(a) * 0.14 * Math.cos(i * 0.9), Math.sin(a) * 0.14 * Math.sin(i * 0.9)], buf, 0, { ds: 0.05, maxSteps: 500, bound: 4.5, stopR: 0.14 });
    if (n < 4) continue;
    const pts = buf.slice(0, n * 3), len = new Float32Array(n);
    for (let j = 1; j < n; j++) len[j] = len[j - 1] + Math.hypot(pts[j * 3] - pts[j * 3 - 3], pts[j * 3 + 1] - pts[j * 3 - 2], pts[j * 3 + 2] - pts[j * 3 - 1]);
    lines.push({ pts, len, n });
  }
  return lines;
})();

const magnet: Formation = (k, t, _f, o) => {
  const L = MAGNET_LINES[k % Math.max(1, MAGNET_LINES.length)];
  if (!L) {
    o.p.set(0, 0, 0);
    return;
  }
  const total = L.len[L.n - 1];
  const s = ((R[0][k] + t * 0.28) % 1) * total;
  let i = 1;
  while (i < L.n - 1 && L.len[i] < s) i++;
  const u = (s - L.len[i - 1]) / (L.len[i] - L.len[i - 1] || 1);
  o.p.set(
    L.pts[i * 3 - 3] + (L.pts[i * 3] - L.pts[i * 3 - 3]) * u,
    L.pts[i * 3 - 2] + (L.pts[i * 3 + 1] - L.pts[i * 3 - 2]) * u,
    L.pts[i * 3 - 1] + (L.pts[i * 3 + 2] - L.pts[i * 3 - 1]) * u,
  );
  o.c.copy(C.cosmic).lerp(C.soft, R[1][k] * 0.7);
  o.a = 0.9;
};

const galaxy: Formation = (k, t, _f, o) => {
  // two logarithmic spiral arms; inner stars go round faster
  const r = 0.12 + 3.0 * Math.pow(R[0][k], 0.7);
  const arm = k % 2;
  const spread = (R[1][k] - 0.5) * (0.35 + 0.5 * (1 - r / 3.2));
  const th = arm * Math.PI + 2.3 * Math.log(1 + r * 1.4) + spread - t * (0.9 / (0.5 + r));
  o.p.set(r * Math.cos(th), (R[2][k] - 0.5) * 0.18 * (1.3 - r / 3.2), r * Math.sin(th));
  if (r < 0.55) o.c.copy(C.amber).lerp(C.soft, R[3][k]);
  else o.c.copy(C.cosmic).lerp(C.nebula, R[3][k]).lerp(C.soft, 0.15);
  o.a = r < 0.55 ? 1 : 0.75;
};

const R_ROAD = 2.1, BANK = 0.42, ROAD_H = 0.9 * Math.tan(BANK);
export const carAngle = (t: number) => t * 1.3;
const road: Formation = (k, t, _f, o) => {
  if (R[0][k] < 0.55) {
    // the road's two edges
    const th = R[1][k] * Math.PI * 2, outer = R[2][k] > 0.5;
    const rr = R_ROAD + (outer ? 0.45 : -0.45);
    o.p.set(Math.cos(th) * rr, (outer ? 0.5 : -0.5) * ROAD_H, Math.sin(th) * rr);
    o.c.copy(C.soft);
    o.a = 0.35;
  } else {
    // a light trail behind the car
    const u = (R[0][k] - 0.55) / 0.45;
    const th = carAngle(t) - u * 2.6;
    const rr = R_ROAD + (R[1][k] - 0.5) * 0.12;
    o.p.set(Math.cos(th) * rr, 0.08 + (R[2][k] - 0.5) * 0.05, Math.sin(th) * rr);
    o.c.copy(C.amber).lerp(C.soft, 1 - u);
    o.a = 1 - u * 0.9;
  }
};

const collapse: Formation = (k, _t, _f, o) => {
  ball(k, 0.05, o.p);
  o.c.copy(C.soft);
  o.a = 1;
};

const FORMATIONS: Formation[] = [atom, nucleus, wave, prism, magnet, galaxy, road, collapse];

/** The journey's own clock (seconds), shared by the particles and the scene details. */
export const journeyClock = { t: 0 };

const A: Out = { p: new THREE.Vector3(), c: new THREE.Color(), a: 1 };
const B: Out = { p: new THREE.Vector3(), c: new THREE.Color(), a: 1 };

function writeParticles(geo: THREE.BufferGeometry, J: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = geo.attributes.color as THREE.BufferAttribute;
  const alp = geo.attributes.alpha as THREE.BufferAttribute;
  const i = Math.min(FORMATIONS.length - 1, Math.floor(J));
  const f = J - i;
  const t = journeyClock.t;
  // burst out of the singularity into the first formation, or flow from one formation into the next
  let a = i, b = i, w = 0;
  if (J < 0.2) [a, b, w] = [7, 0, e3(J / 0.2)];
  else if (f >= LEAVE && i < FORMATIONS.length - 1) [a, b, w] = [i, i + 1, e3((f - LEAVE) / (1 - LEAVE))];
  for (let k = 0; k < N; k++) {
    FORMATIONS[a](k, t, a === i ? f : 1, A);
    if (w > 0) {
      FORMATIONS[b](k, t, 0, B);
      // each particle leaves at its own moment, so the cloud flows rather than jumps
      const wk = e3((w - R[3][k] * 0.35) / 0.65);
      A.p.lerp(B.p, wk);
      A.c.lerp(B.c, wk);
      A.a += (B.a - A.a) * wk;
      // and swings out a little on the way, for a sweeping path
      A.p.y += Math.sin(Math.PI * wk) * 0.6 * (R[2][k] - 0.5);
    }
    pos.setXYZ(k, A.p.x, A.p.y, A.p.z);
    col.setXYZ(k, A.c.r, A.c.g, A.c.b);
    alp.setX(k, A.a);
  }
  pos.needsUpdate = col.needsUpdate = alp.needsUpdate = true;
}

function setPx(m: THREE.ShaderMaterial, px: number) {
  m.uniforms.uPx.value = px;
}

function Particles() {
  const { geometry, material } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute("alpha", new THREE.BufferAttribute(new Float32Array(N), 1));
    g.setAttribute("size", new THREE.BufferAttribute(Float32Array.from(R[2], (x) => 0.6 + x * 1.2), 1));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uPx: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec3 color; attribute float alpha; attribute float size;
        uniform float uPx;
        varying vec3 vC; varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vC = color; vA = alpha;
          gl_PointSize = uPx * size * 9.0 * (6.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = (exp(-d * d * 7.0) + exp(-d * d * 2.2) * 0.35) * vA;
          gl_FragColor = vec4(vC * a, a);
        }`,
    });
    return { geometry: g, material: m };
  }, []);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);
  const pts = useRef<THREE.Points>(null);
  useFrame(({ viewport }) => {
    const on = cinema.montage > 0.5;
    if (pts.current) pts.current.visible = on;
    if (!on) return;
    setPx(material, viewport.dpr);
    writeParticles(geometry, cinema.journey);
  });
  return <points ref={pts} geometry={geometry} material={material} frustumCulled={false} visible={false} />;
}

// ---------------------------------------------------------------------------
// Details that sit with each formation (they appear once the particles arrive)
// ---------------------------------------------------------------------------

let glowTex: THREE.Texture | null = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

function Glow({ color, scale, position = [0, 0, 0], pulse }: { color: string; scale: number; position?: V3; pulse?: () => number }) {
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), [color]);
  useEffect(() => () => mat.dispose(), [mat]);
  const s = useRef<THREE.Sprite>(null);
  useFrame(() => {
    s.current?.scale.setScalar(scale * (pulse ? pulse() : 1));
  });
  return <sprite ref={s} material={mat} position={position} />;
}

const ring = (r: number, n = 120): V3[] => Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r, 0]);
const ORBIT_ROT = ORBITS.map((o) => new THREE.Euler().setFromRotationMatrix(o.m));

function AtomDetail() {
  return (
    <>
      <Glow color={AMBER} scale={1.6} pulse={() => 1 + 0.08 * Math.sin(journeyClock.t * 6)} />
      {ORBIT_ROT.map((r, i) => (
        <group key={i} rotation={r}>
          <Line points={ring(1.8)} color={SOFT} lineWidth={1} transparent opacity={0.18} />
        </group>
      ))}
    </>
  );
}

function NucleusDetail() {
  // the flash of the split
  const flash = () => {
    const f = cinema.journey - 1;
    return 0.4 + 3.2 * Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (f - 0.3) / 0.35))));
  };
  return <Glow color={AMBER} scale={1.4} pulse={flash} />;
}

function WaveDetail() {
  return (
    <>
      <Line points={[[-3.4, 0, 0], [3.6, 0, 0]]} color={SOFT} lineWidth={1} transparent opacity={0.3} />
      <VectorArrow quantity="velocity" from={[3.3, 0, 0]} vec={[1, 0, 0]} scale={0.45} label="c" />
      <Label3D position={[-3.3, 1.15, 0]} tone="fg">E</Label3D>
      <Label3D position={[-3.3, 0.1, 1.15]} tone="second">B</Label3D>
    </>
  );
}

function PrismDetail() {
  const { geo, edges } = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.62, 0.62, 1.3, 3, 1);
    g.rotateX(Math.PI / 2);
    return { geo: g, edges: new THREE.EdgesGeometry(g) };
  }, []);
  useEffect(() => () => {
    geo.dispose();
    edges.dispose();
  }, [geo, edges]);
  return (
    <group rotation={[0, 0, Math.PI / 2 + Math.PI / 6 - 0.52]}>
      <mesh geometry={geo}>
        <meshBasicMaterial color={COSMIC} transparent opacity={0.16} depthWrite={false} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={SOFT} transparent opacity={0.7} />
      </lineSegments>
    </group>
  );
}

function MagnetDetail() {
  return (
    <>
      <mesh position={[0.38, 0, 0]}>
        <boxGeometry args={[0.76, 0.3, 0.3]} />
        <meshBasicMaterial color={AMBER} toneMapped={false} />
      </mesh>
      <mesh position={[-0.38, 0, 0]}>
        <boxGeometry args={[0.76, 0.3, 0.3]} />
        <meshBasicMaterial color={SOFT} toneMapped={false} />
      </mesh>
      <Label3D position={[0.62, 0.32, 0]} tone="accent">N</Label3D>
      <Label3D position={[-0.62, 0.32, 0]} tone="fg">S</Label3D>
    </>
  );
}

function GalaxyDetail() {
  return <Glow color={AMBER} scale={2.2} pulse={() => 1 + 0.05 * Math.sin(journeyClock.t * 3)} />;
}

function RoadDetail() {
  const car = useRef<THREE.Group>(null);
  useFrame(() => {
    const a = carAngle(journeyClock.t);
    if (!car.current) return;
    car.current.position.set(Math.cos(a) * R_ROAD, 0.12, Math.sin(a) * R_ROAD);
    car.current.rotation.set(0, -a, 0);
    car.current.rotateZ(BANK);
  });
  const at = (): V3 => {
    const a = carAngle(journeyClock.t);
    return [Math.cos(a) * R_ROAD, 0.32, Math.sin(a) * R_ROAD];
  };
  const normal = () => {
    const a = carAngle(journeyClock.t);
    return { from: at(), vec: [-Math.cos(a) * Math.sin(BANK), Math.cos(BANK), -Math.sin(a) * Math.sin(BANK)] as V3 };
  };
  return (
    <>
      <mesh>
        <cylinderGeometry args={[R_ROAD + 0.45, R_ROAD - 0.45, ROAD_H, 72, 1, true]} />
        <meshBasicMaterial color="#0b1424" side={THREE.DoubleSide} transparent opacity={0.85} />
      </mesh>
      <group ref={car}>
        <mesh position={[0, 0.07, 0]}>
          <boxGeometry args={[0.24, 0.14, 0.46]} />
          <meshBasicMaterial color={AMBER} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.17, -0.03]}>
          <boxGeometry args={[0.2, 0.09, 0.24]} />
          <meshBasicMaterial color={SOFT} toneMapped={false} />
        </mesh>
        <Glow color={AMBER} scale={0.9} position={[0, 0.08, 0.26]} />
      </group>
      <VectorArrow quantity="force" get={normal} scale={0.9} label="N" />
      <VectorArrow quantity="force" get={() => ({ from: at(), vec: [0, -1, 0] })} scale={0.7} label="mg" />
    </>
  );
}

const DETAILS = [AtomDetail, NucleusDetail, WaveDetail, PrismDetail, MagnetDetail, GalaxyDetail, RoadDetail];

/** The journey: the particle cloud, plus each topic's details while the particles hold that topic. */
export function Montage() {
  const groups = useRef<(THREE.Group | null)[]>([]);
  useFrame((_, dt) => {
    if (cinema.montage > 0.5 && !motion.reduced) journeyClock.t += dt;
    const J = cinema.journey;
    const i = Math.floor(J), f = J - i;
    groups.current.forEach((g, k) => {
      if (!g) return;
      const show = cinema.montage > 0.5 && k === i ? e3((f - 0.08) / 0.14) * (1 - e3((f - LEAVE + 0.06) / 0.12)) : 0;
      g.visible = show > 0.01;
      g.scale.setScalar(0.85 + 0.15 * show);
    });
  });
  return (
    <>
      <Particles />
      {DETAILS.map((D, k) => (
        <group
          key={k}
          visible={false}
          ref={(g) => {
            groups.current[k] = g;
          }}
        >
          <D />
        </group>
      ))}
    </>
  );
}
