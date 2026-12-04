"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { palette } from "@/lib/tokens";
import { SceneCanvas } from "@/components/scenes/SceneCanvas";
import { Label3D } from "@/components/scenes/Label3D";
import type { Gas } from "./model";

/** World units per simulation length unit. */
const W = 0.6;
const TRAIL = 90;

export function GasWorld({ gas, single = false, trace = true, drive }: { gas: { current: Gas }; single?: boolean; trace?: boolean; drive?: (dt: number) => void }) {
  useFrame((_, dt) => drive?.(Math.min(dt, 1 / 30)));
  const mols = useRef<THREE.InstancedMesh>(null);
  const tracked = useRef<THREE.Mesh>(null);
  const box = useRef<THREE.LineSegments>(null);
  const obj = useMemo(() => new THREE.Object3D(), []);
  const trail = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
    // Points are rewritten every frame, so the bounding sphere three.js computed once is stale: never cull.
    return Object.assign(new THREE.Line(g, new THREE.LineBasicMaterial({ color: palette.vermilion, transparent: true, opacity: 0.6, toneMapped: false })), { frustumCulled: false });
  }, []);
  const trailRef = useRef<THREE.Line>(null);
  const history = useRef<number[]>([]);
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), []);

  useFrame(() => {
    const g = gas.current;
    const m = mols.current;
    if (!m) return;
    const n = single ? 0 : g.n;
    for (let i = 0; i < n; i++) {
      obj.position.set(g.pos[i * 3] * W, g.pos[i * 3 + 1] * W, g.pos[i * 3 + 2] * W);
      obj.updateMatrix();
      m.setMatrixAt(i, obj.matrix);
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    box.current?.scale.setScalar(g.side * W);
    // Molecule 0 is followed, with a short trail.
    const p = [g.pos[0] * W, g.pos[1] * W, g.pos[2] * W];
    tracked.current?.position.set(p[0], p[1], p[2]);
    const h = history.current;
    h.push(...p);
    if (h.length > TRAIL * 3) h.splice(0, h.length - TRAIL * 3);
    const line = trailRef.current;
    if (line) {
      line.visible = trace;
      const pos = line.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < h.length; i++) pos.array[i] = h[i];
      pos.needsUpdate = true;
      line.geometry.setDrawRange(0, h.length / 3);
    }
  });

  return (
    <>
      <lineSegments ref={box} geometry={edges}>
        <lineBasicMaterial color={palette.paper} transparent opacity={0.7} toneMapped={false} />
      </lineSegments>
      <instancedMesh ref={mols} args={[undefined, undefined, 600]} frustumCulled={false}>
        <sphereGeometry args={[0.028, 8, 6]} />
        <meshBasicMaterial color={palette.cobalt} toneMapped={false} />
      </instancedMesh>
      <mesh ref={tracked}>
        <sphereGeometry args={[0.05, 12, 8]} />
        <meshBasicMaterial color={palette.vermilion} toneMapped={false} />
      </mesh>
      <primitive ref={trailRef} object={trail} />
      <Label3D position={[0, -gas.current.side * W * 0.5 - 0.25, 0]} tone="muted">
        {single ? "one molecule: every bounce pushes the wall" : `${gas.current.n} molecules`}
      </Label3D>
    </>
  );
}

export default function GasScene(props: Parameters<typeof GasWorld>[0] & { fill?: boolean }) {
  return (
    <SceneCanvas
      fill={props.fill}
      label="Gas molecules flying around a box and bouncing off its walls. One molecule is highlighted with its path."
      camera={{ position: [2.6, 2, 4.2], fov: 38 }}
      target={[0, 0, 0]}
    >
      <GasWorld {...props} />
    </SceneCanvas>
  );
}

