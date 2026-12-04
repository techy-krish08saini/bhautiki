"use client";

import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { SceneHtml as Html } from "@/components/scenes/SceneHtml";
import * as THREE from "three";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { VectorArrow } from "@/components/scenes/VectorArrow";
import { palette, plate } from "@/lib/tokens";
import { detectTier, tierScale } from "@/lib/perf";
import * as P from "./physics";
import { lerp, mix, type LandingState } from "./stages";
import { LandingFallback } from "./LandingFallback";

type St = RefObject<LandingState>;

// ---- Constants (scene units are metres for the pendulum) ----
const L = 2.5; // pendulum length, m  → T₀ = 2π√(2.5/9.8) ≈ 3.17 s
const DEG = Math.PI / 180;
const TH_HERO = 12 * DEG;
const TH_WIDE = 38 * DEG;
const A_ORB = L / 1.5; // semi-major axis, so aphelion a(1+e) = L: the bob's resting point
const E_ORB = 0.5;
const GM = 7.3; // scene units; T = 2π√(a³/GM) ≈ 5.0 s
const T_ORB = P.keplerPeriod(A_ORB, GM);
const PATH_N = 600; // samples per orbit
const SECTORS = 10; // equal time slices per orbit
const WAVE_C = 3; // wave speed, scene units/s
const WAVE_W = 2 * Math.PI * 1; // ω for f = 1 Hz → λ = c/f = 3
const WAVE_X = 9.5;
const CHARGE_A = 0.3;

const dtClamp = (dt: number) => Math.min(dt, 1 / 30);

/** A DOM label whose opacity (and optionally position) is set every frame. */
function FadeLabel({
  opacity,
  position = [0, 0, 0],
  follow,
  children,
  className = "text-plate-fg",
}: {
  opacity: () => number;
  position?: [number, number, number];
  follow?: () => [number, number, number];
  children: ReactNode;
  className?: string;
}) {
  const g = useRef<THREE.Group>(null);
  const div = useRef<HTMLDivElement>(null);
  useFrame(() => {
    const o = opacity();
    if (div.current) div.current.style.opacity = o.toFixed(3);
    if (follow && g.current) g.current.position.set(...follow());
  });
  return (
    <group ref={g} position={position}>
      <Html center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <div ref={div} className={`num whitespace-nowrap text-[11px] select-none ${className}`} style={{ opacity: 0 }}>
          {children}
        </div>
      </Html>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Camera: keyframed by scroll, eased toward its target so scroll jumps glide.
// ---------------------------------------------------------------------------
const KEYS: { p: number; pos: [number, number, number]; tgt: [number, number, number] }[] = [
  { p: 0.0, pos: [0.3, -1.1, 8.4], tgt: [0, -1.35, 0] },
  { p: 0.22, pos: [1.6, -0.7, 7.8], tgt: [0, -1.3, 0] },
  { p: 0.42, pos: [2.2, 1.4, 8.6], tgt: [0, -0.8, 0] },
  { p: 0.63, pos: [3.6, 3.4, 10.8], tgt: [-0.2, 0, 0] },
  { p: 0.8, pos: [-1.0, 3.4, 10.8], tgt: [0.6, 0, 0] },
  { p: 1.0, pos: [1.2, 0.15, 12], tgt: [1.2, 0, 0] },
];

function CameraRig({ stRef }: { stRef: St }) {
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const pos = useRef(new THREE.Vector3(...KEYS[0].pos));
  const tgt = useRef(new THREE.Vector3(...KEYS[0].tgt));
  const want = useRef({ pos: new THREE.Vector3(), tgt: new THREE.Vector3() });

  // Compose off-centre: subject sits right of the text on desktop, above it on phones.
  useEffect(() => {
    const cam = get().camera as THREE.PerspectiveCamera;
    const { width: w, height: h } = size;
    if (w >= 1024) cam.setViewOffset(w, h, -w * 0.16, 0, w, h);
    else cam.setViewOffset(w, h, 0, h * 0.14, w, h);
    cam.updateProjectionMatrix();
    return () => {
      cam.clearViewOffset();
    };
  }, [get, size]);

  useFrame(({ camera }, dt) => {
    const p = stRef.current.p;
    let i = 0;
    while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const u = Math.min(1, Math.max(0, (p - a.p) / (b.p - a.p)));
    const s = u * u * (3 - 2 * u);
    want.current.pos.set(lerp(a.pos[0], b.pos[0], s), lerp(a.pos[1], b.pos[1], s), lerp(a.pos[2], b.pos[2], s));
    want.current.tgt.set(lerp(a.tgt[0], b.tgt[0], s), lerp(a.tgt[1], b.tgt[1], s), lerp(a.tgt[2], b.tgt[2], s));
    const k = stRef.current.reduced ? 1 : 1 - Math.exp(-dtClamp(dt) * 5);
    pos.current.lerp(want.current.pos, k);
    tgt.current.lerp(want.current.tgt, k);
    camera.position.copy(pos.current);
    camera.lookAt(tgt.current);
  });
  return null;
}

// ---------------------------------------------------------------------------
// The central body: pendulum pivot → star → +q (oscillates in the wave stage)
// ---------------------------------------------------------------------------
function CentralBody({ stRef, chargeYRef }: { stRef: St; chargeYRef: RefObject<number> }) {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const paper = useMemo(() => new THREE.Color(palette.paper), []);
  const verm = useMemo(() => new THREE.Color(palette.vermilion), []);
  useFrame(() => {
    const m = mix(stRef.current.p);
    const r = lerp(0.05, 0.2, m.orbit) * (1 - 0.25 * m.charge) * (1 - m.flat) + 1e-4;
    mesh.current?.scale.setScalar(r);
    mesh.current?.position.set(0, chargeYRef.current, 0);
    mat.current?.color.copy(paper).lerp(verm, m.charge);
  });
  return (
    <>
      <mesh ref={mesh}>
        <sphereGeometry args={[1, 32, 16]} />
        <meshBasicMaterial ref={mat} color={palette.paper} toneMapped={false} />
      </mesh>
      <FadeLabel opacity={() => { const m = mix(stRef.current.p); return m.charge * (1 - m.flat); }} follow={() => [0, chargeYRef.current + 0.42, 0]} className="text-vermilion">
        +q
      </FadeLabel>
      <FadeLabel opacity={() => { const m = mix(stRef.current.p); return m.orbit * (1 - m.charge) * 0.9; }} position={[0, 0.45, 0]} className="text-plate-muted">
        M
      </FadeLabel>
    </>
  );
}

// ---------------------------------------------------------------------------
// Pendulum → orbit
// ---------------------------------------------------------------------------
function PendulumOrbit({ stRef }: { stRef: St }) {
  const pend = useRef(P.createPendulum(TH_HERO));
  const body = useRef(P.orbitAtAphelion(A_ORB, E_ORB, GM));
  const tOrb = useRef(0);
  const lastTh0 = useRef(TH_HERO);
  const bob = useRef(new THREE.Vector3(0, -L, 0));
  const vel = useRef(new THREE.Vector3());

  const bobMesh = useRef<THREE.Mesh>(null);
  const bobMat = useRef<THREE.MeshBasicMaterial>(null);
  const stringRef = useRef<THREE.Line>(null);
  const ceilMat = useRef<THREE.LineBasicMaterial>(null);
  const pathRef = useRef<THREE.Line>(null);
  const sectorRefs = useRef<(THREE.Mesh | null)[]>([]);

  // One orbit, precomputed with the same integrator, for the trail and the equal-time sectors.
  const path = useMemo(() => {
    const b = P.orbitAtAphelion(A_ORB, E_ORB, GM);
    const pts = new Float32Array((PATH_N + 1) * 3);
    for (let i = 0; i <= PATH_N; i++) {
      pts[i * 3] = b.x;
      pts[i * 3 + 1] = b.y;
      P.stepOrbit(b, GM, T_ORB / PATH_N);
    }
    return pts;
  }, []);

  const pathObj = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(path, 3));
    return new THREE.Line(g, new THREE.LineBasicMaterial({ color: plate.muted, transparent: true, toneMapped: false }));
  }, [path]);

  const stringObj = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    return new THREE.Line(g, new THREE.LineBasicMaterial({ color: palette.paper, transparent: true, toneMapped: false }));
  }, []);

  // Sector k: fan from the centre over path samples [k·n, (k+1)·n]. Area computed, not assumed.
  const sectors = useMemo(() => {
    const per = PATH_N / SECTORS;
    return Array.from({ length: SECTORS }, (_, k) => {
      const tri: number[] = [];
      const flat: number[] = [];
      for (let i = k * per; i < (k + 1) * per; i++) {
        tri.push(0, 0, 0, path[i * 3], path[i * 3 + 1], 0, path[(i + 1) * 3], path[(i + 1) * 3 + 1], 0);
      }
      for (let i = k * per; i <= (k + 1) * per; i++) flat.push(path[i * 3], path[i * 3 + 1]);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(tri, 3));
      return { geo: g, area: P.fanArea(flat), tris: per };
    });
  }, [path]);

  useFrame((_, rawDt) => {
    const s = stRef.current;
    const dt = dtClamp(rawDt);
    const m = mix(s.p);
    const live = s.live;

    // --- Pendulum: θ'' = −(g/L) sin θ (RK4, 4 substeps)
    const th0 = lerp(TH_HERO, TH_WIDE, m.amp);
    const pd = pend.current;
    if (s.reduced) {
      pd.th = th0; // still diagram: bob held at its turning point
      pd.om = 0;
    } else {
      if (Math.abs(th0 - lastTh0.current) > 1e-5) {
        P.rescaleAmplitude(pd, L, th0);
        lastTh0.current = th0;
      }
      for (let i = 0; i < 4; i++) P.stepPendulum(pd, L, dt / 4);
    }
    live.th0Deg = th0 / DEG;
    live.Tformula = P.smallAnglePeriod(L);
    live.Tmeasured = s.reduced ? P.largeAnglePeriod(L, th0) : pd.period || live.Tformula;
    const px = L * Math.sin(pd.th), py = -L * Math.cos(pd.th);
    const pvx = L * pd.om * Math.cos(pd.th), pvy = L * pd.om * Math.sin(pd.th);

    // --- Orbit: r'' = −GM r̂/r² (velocity Verlet). Restarts from aphelion each time it begins.
    const b = body.current;
    if (m.orbit <= 0) {
      Object.assign(b, P.orbitAtAphelion(A_ORB, E_ORB, GM));
      tOrb.current = 0;
    } else if (s.reduced) {
      tOrb.current = T_ORB * 0.999; // full ellipse, all sectors shown
      const i = PATH_N - 1;
      b.x = path[i * 3];
      b.y = path[i * 3 + 1];
    } else {
      P.stepOrbit(b, GM, dt);
      tOrb.current += dt;
    }

    // --- Blend: the bob becomes the planet
    const k = m.orbit;
    bob.current.set(lerp(px, b.x, k), lerp(py, b.y, k), 0);
    vel.current.set(lerp(pvx, b.vx, k), lerp(pvy, b.vy, k), 0);
    const fade = 1 - m.field;
    bobMesh.current?.position.copy(bob.current);
    bobMesh.current?.scale.setScalar(0.12 * (0.4 + 0.6 * fade));
    if (bobMat.current) bobMat.current.opacity = fade;

    // String from pivot to bob, fading as gravity replaces it
    const sp = stringRef.current?.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (sp && stringRef.current) {
      sp.setXYZ(1, bob.current.x, bob.current.y, 0);
      sp.needsUpdate = true;
      (stringRef.current.material as THREE.LineBasicMaterial).opacity = 1 - k;
      stringRef.current.visible = k < 1;
    }
    if (ceilMat.current) ceilMat.current.opacity = (1 - k) * 0.6;

    // Trail and sectors
    const lap = (tOrb.current % T_ORB) / T_ORB;
    const shown = Math.floor(lap * PATH_N) + 1;
    if (pathRef.current) {
      pathRef.current.geometry.setDrawRange(0, tOrb.current >= T_ORB ? PATH_N + 1 : shown);
      (pathRef.current.material as THREE.LineBasicMaterial).opacity = k * fade * 0.8;
      pathRef.current.visible = k > 0;
    }
    const dtSector = T_ORB / SECTORS;
    const cur = Math.floor((tOrb.current % T_ORB) / dtSector);
    const sOp = smooth01((k - 0.6) / 0.4) * fade;
    sectorRefs.current.forEach((mesh, j) => {
      if (!mesh) return;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      if (j < cur) {
        mesh.visible = sOp > 0;
        mesh.geometry.setDrawRange(0, Infinity);
        mat.color.set(palette.paper);
        mat.opacity = (j % 2 ? 0.07 : 0.14) * sOp;
      } else if (j === cur) {
        const frac = ((tOrb.current % T_ORB) - j * dtSector) / dtSector;
        mesh.visible = sOp > 0;
        mesh.geometry.setDrawRange(0, Math.max(0, Math.floor(frac * sectors[j].tris)) * 3);
        mat.color.set(palette.vermilion);
        mat.opacity = 0.32 * sOp;
      } else mesh.visible = false;
    });
    live.sectorDt = dtSector;
    live.A1 = cur >= 1 ? sectors[cur - 1].area : sectors[SECTORS - 1].area;
    live.A2 = cur >= 2 ? sectors[cur - 2].area : sectors[(cur - 2 + SECTORS) % SECTORS].area;
  });

  return (
    <group>
      {/* ceiling bracket for the pendulum */}
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[new Float32Array([-0.5, 0, 0, 0.5, 0, 0]), 3]} />
        </bufferGeometry>
        <lineBasicMaterial ref={ceilMat} color={palette.paper} transparent toneMapped={false} />
      </lineSegments>
      <primitive ref={stringRef} object={stringObj} />
      <primitive ref={pathRef} object={pathObj} />
      {sectors.map((s, j) => (
        <mesh key={j} ref={(el) => { sectorRefs.current[j] = el; }} geometry={s.geo} visible={false}>
          <meshBasicMaterial transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      ))}
      <mesh ref={bobMesh} position={[0, -L, 0]}>
        <sphereGeometry args={[1, 24, 12]} />
        <meshBasicMaterial ref={bobMat} color={palette.paper} transparent toneMapped={false} />
      </mesh>
      <VectorArrow
        quantity="velocity"
        scale={0.32}
        label="v"
        get={() => {
          const m = mix(stRef.current.p);
          if (m.field > 0.4 || vel.current.lengthSq() < 1e-6) return null;
          return { from: bob.current, vec: vel.current };
        }}
      />
      <VectorArrow
        quantity="force"
        scale={1}
        label="F"
        get={() => {
          const m = mix(stRef.current.p);
          if (m.orbit < 0.6 || m.field > 0.4) return null;
          // F = GMm/r², toward the centre. Length ∝ 1/r²: 0.25 at aphelion, 9× that at perihelion.
          const r = bob.current.length();
          const mag = 0.25 * ((L * L) / (r * r));
          return { from: bob.current, vec: [(-bob.current.x / r) * mag, (-bob.current.y / r) * mag, 0] };
        }}
      />
    </group>
  );
}

const smooth01 = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------------------
// Field lines: gravity (inward) → +q (outward) → dipole
// ---------------------------------------------------------------------------
const MAX_STEPS = 200;

function FieldLines({ stRef }: { stRef: St }) {
  const nLines = useMemo(() => Math.max(10, Math.round(30 * tierScale[detectTier()])), []);
  const seeds = useMemo(() => P.sphereDirections(nLines).map(([x, y, z]) => [x * 0.22, y * 0.22, z * 0.22] as [number, number, number]), [nLines]);
  const linesRef = useRef<THREE.LineSegments>(null);
  const conesRef = useRef<THREE.InstancedMesh>(null);
  const sinkRef = useRef<THREE.Mesh>(null);
  const lastX = useRef(NaN);
  const sinkX = useRef(14);
  const pts = useMemo(() => new Float32Array(MAX_STEPS * 3), []);
  const seg = useMemo(() => new Float32Array(nLines * MAX_STEPS * 6), [nLines]);
  const cones = useMemo(() => new Array(nLines).fill(null).map(() => ({ p: new THREE.Vector3(), d: new THREE.Vector3(0, 1, 0), ok: false })), [nLines]);
  const mObj = useMemo(() => new THREE.Object3D(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame(() => {
    const s = stRef.current;
    const m = mix(s.p);
    const op = m.field * (1 - m.wave);
    const lines = linesRef.current, cm = conesRef.current;
    if (!lines || !cm) return;
    lines.visible = cm.visible = op > 0.001;
    (lines.material as THREE.LineBasicMaterial).opacity = 0.55 * op;
    (cm.material as THREE.MeshBasicMaterial).opacity = op;
    if (sinkRef.current) {
      sinkRef.current.visible = m.dipole > 0 && m.wave < 1;
      (sinkRef.current.material as THREE.MeshBasicMaterial).opacity = m.dipole * (1 - m.wave);
    }

    // −q slides in during the dipole stage and back out as the wave starts
    const x = lerp(lerp(14, 2.4, m.dipole), 14, m.wave);
    sinkX.current = x;
    s.live.r = x;
    sinkRef.current?.position.set(x, 0, 0);
    if (!lines.visible || Math.abs(x - lastX.current) < 1e-3) return;
    lastX.current = x;

    // Re-trace every line: dp/ds = Ê, with E = Σ q (p − rᵢ)/|p − rᵢ|³
    const cs: P.Charge[] = [{ x: 0, y: 0, z: 0, q: 1 }];
    if (x < 13.9) cs.push({ x, y: 0, z: 0, q: -1 });
    let v = 0;
    seeds.forEach((sd, li) => {
      const n = P.traceFieldLine(cs, sd, pts, 0, { maxSteps: MAX_STEPS, ds: 0.07, bound: 8.5 });
      for (let i = 0; i + 1 < n; i++) {
        seg.set(pts.subarray(i * 3, i * 3 + 6), v);
        v += 6;
      }
      // Arrowhead about 1.2 units along the line
      const ai = Math.min(n - 2, 17);
      const c = cones[li];
      c.ok = ai > 1;
      if (c.ok) {
        c.p.set(pts[ai * 3], pts[ai * 3 + 1], pts[ai * 3 + 2]);
        c.d.set(pts[ai * 3 + 3] - pts[ai * 3], pts[ai * 3 + 4] - pts[ai * 3 + 1], pts[ai * 3 + 5] - pts[ai * 3 + 2]).normalize();
      }
    });
    const geo = lines.geometry;
    (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    geo.setDrawRange(0, v / 3);
  });

  // Cones re-orient every frame because gravity points them inward.
  useFrame(() => {
    const cm = conesRef.current;
    if (!cm || !cm.visible) return;
    const m = mix(stRef.current.p);
    const inward = m.charge < 0.5;
    cones.forEach((c, i) => {
      if (!c.ok) {
        mObj.scale.setScalar(0);
      } else {
        mObj.position.copy(c.p);
        mObj.quaternion.setFromUnitVectors(up, inward ? c.d.clone().negate() : c.d);
        mObj.scale.set(0.05, 0.13, 0.05);
      }
      mObj.updateMatrix();
      cm.setMatrixAt(i, mObj.matrix);
    });
    cm.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <lineSegments ref={linesRef} visible={false} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[seg, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color={palette.paper} transparent toneMapped={false} />
      </lineSegments>
      <instancedMesh ref={conesRef} args={[undefined, undefined, nLines]} visible={false} frustumCulled={false}>
        <coneGeometry args={[1, 1, 10]} />
        <meshBasicMaterial color={palette.paper} transparent toneMapped={false} />
      </instancedMesh>
      <mesh ref={sinkRef} visible={false}>
        <sphereGeometry args={[0.15, 24, 12]} />
        <meshBasicMaterial color={palette.paper} transparent toneMapped={false} />
      </mesh>
      <FadeLabel opacity={() => { const m = mix(stRef.current.p); return m.dipole * (1 - m.wave); }} follow={() => [sinkX.current, 0.42, 0]}>
        −q
      </FadeLabel>
      <FadeLabel opacity={() => { const m = mix(stRef.current.p); return m.field * (1 - m.charge); }} position={[-1.8, 1.7, 0]} className="text-plate-muted">
        g points in
      </FadeLabel>
      <FadeLabel opacity={() => { const m = mix(stRef.current.p); return m.charge * (1 - m.dipole) * (1 - m.wave); }} position={[-1.8, 1.7, 0]} className="text-plate-muted">
        E points out
      </FadeLabel>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Wave: E_y(x,t) = E₀ sin(ω(t − x/c)) behind the wavefront x = ct;  B_z ∝ E_y
// ---------------------------------------------------------------------------
const N_WAVE = 72;

function Wave({ stRef, chargeYRef }: { stRef: St; chargeYRef: RefObject<number> }) {
  const tW = useRef(0);
  const eRef = useRef<THREE.LineSegments>(null);
  const bRef = useRef<THREE.LineSegments>(null);
  const eCurve = useRef<THREE.Line>(null);
  const bCurve = useRef<THREE.Line>(null);
  const axisMat = useRef<THREE.LineBasicMaterial>(null);

  const bufs = useMemo(
    () => ({
      e: new Float32Array(N_WAVE * 6),
      b: new Float32Array(N_WAVE * 6),
      ec: new Float32Array(N_WAVE * 3),
      bc: new Float32Array(N_WAVE * 3),
    }),
    [],
  );
  const curveObjs = useMemo(() => {
    const mk = (arr: Float32Array, color: string) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
      return new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, toneMapped: false }));
    };
    return { e: mk(bufs.ec, palette.vermilion), b: mk(bufs.bc, palette.cobalt) };
  }, [bufs]);

  useFrame((_, rawDt) => {
    const s = stRef.current;
    const m = mix(s.p);
    const dt = dtClamp(rawDt);
    if (m.wave <= 0) tW.current = 0;
    else if (s.reduced) tW.current = 4.2;
    else tW.current += dt;
    const t = tW.current;
    // The charge itself: y_q = A sin ωt
    chargeYRef.current = m.wave > 0 ? CHARGE_A * Math.sin(WAVE_W * t) * m.wave * (1 - m.flat) : 0;

    const amp = 0.95 * m.wave * (1 - m.flat);
    for (let i = 0; i < N_WAVE; i++) {
      const x = 0.35 + (i / (N_WAVE - 1)) * (WAVE_X - 0.35);
      const E = amp * P.radiatedE(x, t, WAVE_W, WAVE_C);
      const B = 0.75 * E; // B = E/c, drawn scaled
      bufs.e.set([x, 0, 0, x, E, 0], i * 6);
      bufs.b.set([x, 0, 0, x, 0, B], i * 6);
      bufs.ec.set([x, E, 0], i * 3);
      bufs.bc.set([x, 0, B], i * 3);
    }
    const vis = m.wave > 0.001;
    for (const r of [eRef.current, bRef.current, eCurve.current, bCurve.current]) {
      if (!r) continue;
      r.visible = vis;
      (r.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    const segOp = m.wave * (1 - m.flat);
    if (eRef.current) (eRef.current.material as THREE.LineBasicMaterial).opacity = 0.45 * segOp;
    if (bRef.current) (bRef.current.material as THREE.LineBasicMaterial).opacity = 0.35 * segOp;
    if (eCurve.current) (eCurve.current.material as THREE.LineBasicMaterial).opacity = segOp;
    if (bCurve.current) (bCurve.current.material as THREE.LineBasicMaterial).opacity = 0.85 * segOp;
    if (axisMat.current) axisMat.current.opacity = m.wave;
  });

  return (
    <group>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[new Float32Array([0, 0, 0, WAVE_X + 0.3, 0, 0]), 3]} />
        </bufferGeometry>
        <lineBasicMaterial ref={axisMat} color={palette.paper} transparent opacity={0} toneMapped={false} />
      </lineSegments>
      <lineSegments ref={eRef} visible={false} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[bufs.e, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color={palette.vermilion} transparent toneMapped={false} />
      </lineSegments>
      <lineSegments ref={bRef} visible={false} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[bufs.b, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color={palette.cobalt} transparent toneMapped={false} />
      </lineSegments>
      <primitive ref={eCurve} object={curveObjs.e} frustumCulled={false} />
      <primitive ref={bCurve} object={curveObjs.b} frustumCulled={false} />
      <FadeLabel opacity={() => { const m = mix(stRef.current.p); return m.wave * (1 - m.flat); }} position={[1.6, 1.25, 0]} className="text-vermilion">
        E
      </FadeLabel>
      <FadeLabel opacity={() => { const m = mix(stRef.current.p); return m.wave * (1 - m.flat); }} position={[1.6, 0, 1.15]} className="text-[color-mix(in_oklab,var(--cobalt)_70%,var(--paper))]">
        B
      </FadeLabel>
      <FadeLabel opacity={() => mix(stRef.current.p).wave} position={[WAVE_X + 0.9, 0, 0]} className="text-plate-muted">
        c →
      </FadeLabel>
    </group>
  );
}

function World({ stRef }: { stRef: St }) {
  const chargeY = useRef(0);
  return (
    <>
      <CameraRig stRef={stRef} />
      <CentralBody stRef={stRef} chargeYRef={chargeY} />
      <PendulumOrbit stRef={stRef} />
      <FieldLines stRef={stRef} />
      <Wave stRef={stRef} chargeYRef={chargeY} />
    </>
  );
}

export default function LandingScene({ stRef, stage }: { stRef: St; stage: number }) {
  return (
    <SceneCanvas
      fill
      glass={false}
      orbit={false}
      label="A pendulum that becomes an orbit, then a field around a charge, then an electromagnetic wave. Each change follows the text beside it."
      camera={{ position: KEYS[0].pos, fov: 32 }}
      fallback={<LandingFallback stage={stage} />}
    >
      <World stRef={stRef} />
    </SceneCanvas>
  );
}
