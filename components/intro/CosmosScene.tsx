"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { detectTier } from "@/lib/perf";
import { cinema, motion, useIntro } from "@/lib/intro/store";
import { fragment, vertex } from "./blackhole.glsl";
import { PhysicsObjects, frameZoom, placeInFinalView } from "./objects";
import { Montage, journeyCamera } from "./montage";

const COL = {
  soft: new THREE.Color("#E8EDF5"),
  amber: new THREE.Color("#D8A66A"),
  cosmic: new THREE.Color("#3A78A8"),
  nebula: new THREE.Color("#7254A6"),
};

/** Seeded random numbers: the same cosmos every visit, and no impure calls during render. */
function rng(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Write shader uniforms (outside React's render, from useFrame). */
function setUniforms(m: THREE.ShaderMaterial, values: Record<string, number>) {
  for (const k in values) m.uniforms[k].value = values[k];
}
function setOpacity(m: THREE.Material, o: number) {
  m.opacity = o;
}

/** The disk's own clock: it runs faster when the timeline spins the disk up, without ever jumping. */
const diskClock = { t: 0 };

/** Pointer (−1…1) and drag offsets, shared by the camera and the dust. */
const pointer = { x: 0, y: 0, sx: 0, sy: 0, dragAz: 0, dragEl: 0, zoom: 0 };

// ---------------------------------------------------------------------------
// Camera: the timeline sets distance and angles; the mouse leans the view;
// dragging turns it; the wheel moves in and out a little.
// ---------------------------------------------------------------------------

function applyZoom(camera: THREE.PerspectiveCamera, zoom: number) {
  camera.zoom = zoom;
  camera.updateProjectionMatrix();
}

/** The journey: one continuous camera path through the seven topics (the mouse still leans it a little). */
function placeJourneyCamera(camera: THREE.Camera, lean: number, aspect: number) {
  const y = journeyCamera(cinema.journey, camera.position);
  // Portrait screens: step back so the wide scenes (the wave, the field lines) fit across
  const back = 1 + Math.max(0, 1 - aspect) * 0.55;
  camera.position.y = y + (camera.position.y - y) * back;
  camera.position.x *= back;
  camera.position.z *= back;
  camera.position.x += pointer.sx * 0.35 * lean;
  camera.position.y += pointer.sy * 0.2 * lean;
  camera.lookAt(0, y, 0);
}

function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  // On tall (portrait) screens widen the view so the whole disk fits across
  useEffect(() => applyZoom(camera, frameZoom(size.width / Math.max(1, size.height))), [camera, size]);
  useFrame((_, dt) => {
    const k = motion.reduced ? 1 : 1 - Math.exp(-dt * 2.5);
    pointer.sx += (pointer.x - pointer.sx) * k;
    pointer.sy += (pointer.y - pointer.sy) * k;
    const lean = motion.reduced ? 0 : 1;
    if (cinema.montage > 0.5) return placeJourneyCamera(camera, lean, size.width / Math.max(1, size.height));
    const az = cinema.azim + pointer.dragAz + pointer.sx * 0.16 * lean;
    const el = Math.max(-0.5, Math.min(0.75, cinema.elev + pointer.dragEl + pointer.sy * 0.1 * lean));
    const d = Math.max(9, cinema.dist * (1 + pointer.zoom));
    camera.position.set(d * Math.cos(el) * Math.sin(az), d * Math.sin(el), d * Math.cos(el) * Math.cos(az));
    camera.lookAt(0, 0, 0);
    // Look a little below the hole, so it sits higher on screen and the text below has room
    camera.rotateX(-cinema.tilt);
  });
  return null;
}

// ---------------------------------------------------------------------------
// The black hole: a full-screen ray tracer behind everything else
// ---------------------------------------------------------------------------

function syncCamera(m: THREE.ShaderMaterial, camera: THREE.Camera) {
  m.uniforms.uCamPos.value.copy(camera.position);
  m.uniforms.uCamRot.value.setFromMatrix4(camera.matrixWorld);
}

function BlackHole({ steps }: { steps: number }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uTime: { value: 0 },
          uMass: { value: 0 },
          uDisk: { value: 0 },
          uHeat: { value: 0.7 },
          uDiskTime: { value: 0 },
          uStars: { value: 0 },
          uWarp: { value: 0 },
          uAspect: { value: 1 },
          uTanFov: { value: 0.4 },
          uSteps: { value: steps },
          uCamPos: { value: new THREE.Vector3() },
          uCamRot: { value: new THREE.Matrix3() },
        },
      }),
    [steps],
  );
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ camera, size, clock }, dt) => {
    if (!motion.reduced) diskClock.t += dt * cinema.spin;
    const cam = camera as THREE.PerspectiveCamera;
    setUniforms(material, {
      uTime: motion.reduced ? 12 : clock.elapsedTime,
      uDiskTime: motion.reduced ? 12 : diskClock.t,
      uMass: cinema.mass,
      uDisk: cinema.disk,
      uHeat: cinema.heat,
      uStars: cinema.stars,
      uWarp: cinema.warp,
      uAspect: size.width / Math.max(1, size.height),
      uTanFov: Math.tan((cam.fov * Math.PI) / 360) / cam.zoom,
    });
    syncCamera(material, camera);
  });
  return (
    <mesh frustumCulled={false} renderOrder={-10} material={material}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// Sparks orbiting just outside the event horizon (Keplerian: inner ones faster)
// ---------------------------------------------------------------------------

const ORBIT_N = 900;

function OrbitingSparks() {
  const { geometry, material } = useMemo(() => {
    const rand = rng(11);
    const g = new THREE.BufferGeometry();
    const seed = new Float32Array(ORBIT_N * 4);
    for (let i = 0; i < ORBIT_N; i++) {
      const r = 3 + Math.pow(rand(), 1.6) * 10;
      seed.set([r, rand() * Math.PI * 2, (rand() - 0.5) * 0.25 * (r / 6), rand()], i * 4);
    }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ORBIT_N * 3), 3));
    g.setAttribute("seed", new THREE.BufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uMass: { value: 0 }, uPx: { value: 1 }, uAmber: { value: COL.amber }, uSoft: { value: COL.soft } },
      vertexShader: /* glsl */ `
        attribute vec4 seed;
        uniform float uTime, uAlpha, uMass, uPx;
        varying float vA; varying float vT;
        void main() {
          float r = seed.x;
          float a = seed.y + uTime * 1.6 / pow(r, 1.5);
          vec3 p = vec3(cos(a) * r, seed.z, sin(a) * r);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          // Hide sparks behind the black hole's shadow (apparent radius ≈ 2.6 R_s)
          vec4 hole = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float behind = mv.z < hole.z ? 1.0 : 0.0; // farther from the camera than the hole
          vec2 off = mv.xy / -mv.z - hole.xy / -hole.z;
          float shadow = 2.6 * uMass / -hole.z;
          float hidden = behind * (1.0 - step(shadow, length(off)));
          vA = uAlpha * (1.0 - hidden) * (0.35 + 0.65 * seed.w);
          vT = clamp((r - 3.0) / 10.0, 0.0, 1.0);
          gl_PointSize = uPx * (1.2 + 1.8 * seed.w) * (24.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uAmber, uSoft;
        varying float vA; varying float vT;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float s = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(mix(uSoft, uAmber, vT) * s * vA, s * vA);
        }`,
    });
    return { geometry: g, material: m };
  }, []);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);
  useFrame(({ viewport }) => {
    setUniforms(material, { uTime: motion.reduced ? 10 : diskClock.t, uAlpha: cinema.disk * 0.9, uMass: cinema.mass, uPx: viewport.dpr });
  });
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

// ---------------------------------------------------------------------------
// Dust between us and the hole: drifts slowly and parts around the cursor
// ---------------------------------------------------------------------------

const DUST_N = 520;

function writeDust(attr: THREE.BufferAttribute, base: Float32Array, push: Float32Array, ray: THREE.Ray, t: number, reduced: boolean) {
  const a = attr.array as Float32Array;
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < DUST_N; i++) {
    const k = i * 3;
    p.set(base[k] + (reduced ? 0 : Math.sin(t * 0.07 + i) * 0.4), base[k + 1] + (reduced ? 0 : Math.cos(t * 0.05 + i * 1.3) * 0.3), base[k + 2]);
    // Push away from the line under the cursor
    ray.closestPointToPoint(p, q);
    const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    const f = reduced ? 0 : Math.max(0, 1 - d / 2.2);
    push[k] += ((dx / d) * f * 1.4 - push[k]) * 0.08;
    push[k + 1] += ((dy / d) * f * 1.4 - push[k + 1]) * 0.08;
    push[k + 2] += ((dz / d) * f * 1.4 - push[k + 2]) * 0.08;
    a[k] = p.x + push[k];
    a[k + 1] = p.y + push[k + 1];
    a[k + 2] = p.z + push[k + 2];
  }
  attr.needsUpdate = true;
}

function Dust() {
  const raycaster = useThree((s) => s.raycaster);
  const { geometry, material, base, push } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const rand = rng(23);
    const b = new Float32Array(DUST_N * 3);
    for (let i = 0; i < DUST_N; i++) {
      // a loose shell between the camera and the hole
      const r = 12 + rand() * 26, th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1);
      b.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.6, r * Math.sin(ph) * Math.sin(th)], i * 3);
    }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(b), 3));
    const m = new THREE.PointsMaterial({ color: COL.soft, size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    return { geometry: g, material: m, base: b, push: new Float32Array(DUST_N * 3) };
  }, []);
  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);
  useFrame(({ clock, camera }) => {
    raycaster.setFromCamera(new THREE.Vector2(pointer.x, pointer.y), camera);
    writeDust(geometry.attributes.position as THREE.BufferAttribute, base, push, raycaster.ray, clock.elapsedTime, motion.reduced);
    setOpacity(material, cinema.dust * 0.55);
  });
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

// ---------------------------------------------------------------------------
// A distant planet with a thin glowing atmosphere
// ---------------------------------------------------------------------------

function Planet() {
  const size = useThree((s) => s.size);
  const position = useMemo(() => placeInFinalView([0.7, 0.3], 52, size.width / Math.max(1, size.height)), [size.width, size.height]);
  const g = useRef<THREE.Group>(null);
  const { body, atmo } = useMemo(() => {
    // Lit from the accretion disk (at the origin): a thin crescent, the rest in shadow
    const b = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { uA: { value: 0 }, uLight: { value: new THREE.Vector3() }, uDay: { value: COL.cosmic.clone().lerp(COL.amber, 0.35) }, uNight: { value: new THREE.Color("#081426") } },
      vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uA; uniform vec3 uLight, uDay, uNight; varying vec3 vN; varying vec3 vW; void main(){ float l = max(dot(normalize(vN), normalize(uLight - vW)), 0.0); vec3 c = mix(uNight * 0.6, uDay, pow(l, 1.4)); gl_FragColor = vec4(c, uA); }`,
    });
    const a = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      uniforms: { uCol: { value: COL.cosmic }, uA: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uCol; uniform float uA; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(uCol * f * 1.4 * uA, f * uA); }`,
    });
    return { body: b, atmo: a };
  }, []);
  useEffect(() => () => {
    body.dispose();
    atmo.dispose();
  }, [body, atmo]);
  useFrame((_, dt) => {
    if (g.current && !motion.reduced) g.current.rotation.y += dt * 0.01;
    const a = cinema.montage > 0.5 ? 0 : cinema.stars;
    setUniforms(body, { uA: a });
    setUniforms(atmo, { uA: a });
  });
  return (
    <group ref={g} position={position}>
      <mesh material={body}>
        <sphereGeometry args={[1.7, 48, 32]} />
      </mesh>
      <mesh material={atmo} scale={1.12}>
        <sphereGeometry args={[1.7, 48, 32]} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Readiness: the cosmos counts as ready once its shaders have compiled and
// a few frames have actually been drawn.
// ---------------------------------------------------------------------------

function ReadySignal() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const frames = useRef(0);
  useEffect(() => {
    gl.compile(scene, camera);
  }, [gl, scene, camera]);
  useFrame(() => {
    frames.current++;
    if (frames.current === 6) useIntro.getState().setTask("cosmos", "done");
  });
  return null;
}

export default function CosmosScene() {
  const tier = detectTier();
  const steps = tier === "high" ? 200 : tier === "mid" ? 140 : 90;
  const dpr: [number, number] = tier === "high" ? [0.75, 1.25] : tier === "mid" ? [0.6, 1] : [0.5, 0.75];
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; az: number; el: number } | null>(null);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      const d = drag.current;
      if (d) {
        pointer.dragAz = d.az - ((e.clientX - d.x) / window.innerWidth) * 2.2;
        pointer.dragEl = Math.max(-0.55, Math.min(0.55, d.el + ((e.clientY - d.y) / window.innerHeight) * 1.2));
      }
    };
    const up = () => (drag.current = null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      Object.assign(pointer, { x: 0, y: 0, sx: 0, sy: 0, dragAz: 0, dragEl: 0, zoom: 0 });
    };
  }, []);

  return (
    <div
      ref={wrap}
      className="absolute inset-0 cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => (drag.current = { x: e.clientX, y: e.clientY, az: pointer.dragAz, el: pointer.dragEl })}
      onWheel={(e) => (pointer.zoom = Math.max(-0.35, Math.min(0.35, pointer.zoom + e.deltaY * 0.0006)))}
    >
      <Canvas
        dpr={dpr}
        gl={{ antialias: false, powerPreference: "high-performance", alpha: false }}
        camera={{ position: [0, 4, 40], fov: 42, near: 0.1, far: 400 }}
        onCreated={({ gl }) => gl.setClearColor("#03050B")}
        aria-hidden
      >
        <PerformanceMonitor flipflops={3} />
        <CameraRig />
        <BlackHole steps={steps} />
        <OrbitingSparks />
        <Dust />
        <Planet />
        <PhysicsObjects />
        <Montage />
        <ReadySignal />
      </Canvas>
    </div>
  );
}
