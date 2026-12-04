"use client";

import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { SceneHtml as Html } from "@/components/scenes/SceneHtml";
import * as THREE from "three";
import { quantityStyle, type Quantity } from "@/lib/tokens";

type V = [number, number, number] | THREE.Vector3;
export type ArrowValue = { from: V; vec: V } | null;

const UP = new THREE.Vector3(0, 1, 0);
const tmpFrom = new THREE.Vector3();
const tmpVec = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();

// Shared unit geometries, base at the origin, pointing +y.
let shaftGeo: THREE.CylinderGeometry | null = null;
let headGeo: THREE.ConeGeometry | null = null;
function geos() {
  if (!shaftGeo) {
    shaftGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
    shaftGeo.translate(0, 0.5, 0);
    headGeo = new THREE.ConeGeometry(1, 1, 16);
    headGeo.translate(0, 0.5, 0);
  }
  return { shaft: shaftGeo!, head: headGeo! };
}

/** Discards fragments along the shaft to draw dashes of a fixed world length. */
function dashedMaterial(color: string) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uLength: { value: 1 }, uDash: { value: 0.12 } },
    vertexShader: `varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uLength; uniform float uDash; varying float vY;
      void main(){ if (fract(vY * uLength / uDash) > 0.55) discard; gl_FragColor = vec4(uColor, 1.0); }`,
  });
}

/**
 * A labelled 3D vector, styled by the physical quantity it represents.
 *
 * Static:   <VectorArrow quantity="force" from={[0,0,0]} vec={[0,-2,0]} label="mg" />
 * Per frame: <VectorArrow quantity="velocity" get={() => ({ from: pos, vec: vel })} />
 *
 * `get` is read every frame without React re-renders. `scale` converts the
 * physical magnitude to world units (e.g. 0.1 world units per m/s).
 * `component` draws a dashed component in the parent's colour.
 */
export function VectorArrow({
  quantity,
  from = [0, 0, 0],
  vec = [0, 1, 0],
  get,
  scale = 1,
  component = false,
  label,
  visible = true,
  thickness = 1,
}: {
  quantity: Quantity;
  from?: V;
  vec?: V;
  get?: () => ArrowValue;
  scale?: number;
  component?: boolean;
  label?: ReactNode;
  visible?: boolean;
  thickness?: number;
}) {
  const style = quantityStyle[quantity];
  const group = useRef<THREE.Group>(null);
  const shaft = useRef<THREE.Mesh>(null);
  const head = useRef<THREE.Mesh>(null);
  const labelAnchor = useRef<THREE.Group>(null);
  const { shaft: sg, head: hg } = geos();

  const r = 0.018 * (0.6 + style.weight) * thickness * (component ? 0.8 : 1);
  const material = useMemo(
    () =>
      component
        ? dashedMaterial(style.color)
        : new THREE.MeshBasicMaterial({ color: style.color, toneMapped: false }),
    [component, style.color],
  );
  const headMat = useMemo(() => new THREE.MeshBasicMaterial({ color: style.color, toneMapped: false }), [style.color]);
  useLayoutEffect(() => () => {
    material.dispose();
    headMat.dispose();
  }, [material, headMat]);

  const apply = (v: ArrowValue) => {
    const g = group.current;
    if (!g || !shaft.current || !head.current) return;
    if (!v || !visible) {
      g.visible = false;
      return;
    }
    if (Array.isArray(v.from)) tmpFrom.fromArray(v.from);
    else tmpFrom.copy(v.from);
    if (Array.isArray(v.vec)) tmpVec.fromArray(v.vec);
    else tmpVec.copy(v.vec);
    tmpVec.multiplyScalar(scale);
    const len = tmpVec.length();
    if (len < 1e-4) {
      g.visible = false;
      return;
    }
    g.visible = true;
    g.position.copy(tmpFrom);
    tmpQ.setFromUnitVectors(UP, tmpVec.divideScalar(len));
    g.quaternion.copy(tmpQ);
    const hl = Math.min(0.16 * (0.7 + style.weight * 0.5) * thickness, len * 0.45);
    const hr = Math.max(r * 3.2, hl * 0.34);
    shaft.current.scale.set(r, Math.max(len - hl, 1e-4), r);
    head.current.position.y = len - hl;
    head.current.scale.set(hr, hl, hr);
    // Read the material through the mesh ref: three.js objects are mutable by design.
    const mat = shaft.current.material as THREE.Material;
    if (mat instanceof THREE.ShaderMaterial) mat.uniforms.uLength.value = len - hl;
    labelAnchor.current?.position.set(0, len + 0.14, 0);
  };

  useLayoutEffect(() => {
    if (!get) apply({ from, vec });
  });

  useFrame(() => {
    if (get) apply(get());
  });

  return (
    <group ref={group} visible={visible}>
      <mesh ref={shaft} geometry={sg} material={material} renderOrder={2} />
      <mesh ref={head} geometry={hg} material={headMat} renderOrder={2} />
      {label && visible && (
        <group ref={labelAnchor}>
          <Html center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
            <span
              className="num text-[11px] whitespace-nowrap select-none"
              style={{ color: quantity === "velocity" ? "color-mix(in oklab, var(--cobalt) 70%, var(--paper))" : style.color }}
            >
              {label}
            </span>
          </Html>
        </group>
      )}
    </group>
  );
}
