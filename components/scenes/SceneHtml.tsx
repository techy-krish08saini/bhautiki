"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";

type Vec3 = [number, number, number];
const tmp = new THREE.Vector3();

/** The label's DOM element and React root, kept for the life of the label. */
type Host = {
  el: HTMLDivElement;
  root: Root | null;
  pending: number;
  live: boolean;
  transform: string;
  /** Content box relative to the anchor point, re-measured every so often (text can change). */
  box: { l: number; t: number; w: number; h: number } | null;
  frames: number;
};

function makeHost(): Host {
  const el = document.createElement("div");
  // Hidden until a frame has placed it, so it never flashes at the corner.
  el.style.cssText = "position:absolute;top:0;left:0;z-index:10;pointer-events:none;visibility:hidden;";
  return { el, root: null, pending: 0, live: false, transform: "", box: null, frames: 0 };
}

function attach(h: Host, parent: HTMLElement) {
  // A teardown immediately followed by a set-up (React dev double-invoking
  // effects, or the canvas element changing) cancels its unmount and reuses
  // the root. Recreating it would null the refs the scene writes live
  // readouts into.
  window.clearTimeout(h.pending);
  h.root ??= createRoot(h.el);
  h.el.style.visibility = "hidden";
  h.transform = "";
  parent.appendChild(h.el);
  h.live = true;
}

function detach(h: Host) {
  h.live = false;
  h.el.remove();
  // Unmount after the current render: unmounting a root synchronously from
  // inside another root's commit is what left drei's labels blank.
  h.pending = window.setTimeout(() => {
    h.root?.unmount();
    h.root = null;
  }, 0);
}

/** Gap kept between a label and the edge of its plate, px. */
const EDGE = 6;

/**
 * Put the label at (x, y), nudged inward if it would run off the plate: a
 * label at the edge of a scene slides in just enough to be read in full.
 */
function place(h: Host, shown: boolean, x: number, y: number, W: number, H: number) {
  const vis = shown ? "visible" : "hidden";
  if (h.el.style.visibility !== vis) h.el.style.visibility = vis;
  if (!shown) return;
  // Measure the content's box relative to the anchor now and then (its text can change).
  if (!h.box || h.frames++ % 20 === 0) {
    const c = h.el.firstElementChild?.firstElementChild ?? h.el.firstElementChild;
    if (c) {
      const er = h.el.getBoundingClientRect(), cr = c.getBoundingClientRect();
      if (cr.width > 0) h.box = { l: cr.left - er.left, t: cr.top - er.top, w: cr.width, h: cr.height };
    }
  }
  // Wider than the whole plate (long captions on a phone): wrap onto more lines instead.
  const c = (h.el.firstElementChild?.firstElementChild ?? h.el.firstElementChild) as HTMLElement | null;
  if (c && h.box && h.box.w > W - 2 * EDGE && c.style.whiteSpace !== "normal") {
    c.style.whiteSpace = "normal";
    c.style.width = `${W - 2 * EDGE}px`;
    c.style.textAlign = "center";
    h.box = null;
    return;
  }
  let nx = x, ny = y;
  const b = h.box;
  if (b && b.w <= W - 2 * EDGE + 1) {
    if (nx + b.l < EDGE) nx = EDGE - b.l;
    if (nx + b.l + b.w > W - EDGE) nx = W - EDGE - b.l - b.w;
  }
  if (b && b.h <= H - 2 * EDGE + 1) {
    if (ny + b.t < EDGE) ny = EDGE - b.t;
    if (ny + b.t + b.h > H - EDGE) ny = H - EDGE - b.t - b.h;
  }
  const transform = `translate3d(${nx.toFixed(1)}px,${ny.toFixed(1)}px,0)`;
  if (transform !== h.transform) {
    h.transform = transform;
    h.el.style.transform = transform;
  }
}

/**
 * DOM pinned to a point in a 3D scene: our replacement for drei's <Html>.
 *
 * Why not drei's:
 * - It unmounts its React root synchronously while React is still rendering.
 *   React defers that unmount, and when it lands it can wipe the label that
 *   replaced it, so labels came up blank or blinked while scrolling.
 * - It ignores three.js `visible`, so labels inside hidden groups stayed on
 *   screen. Here the label hides whenever it or any parent is hidden, or when
 *   it is behind the camera.
 *
 * Children render in a separate React root (the scene is not react-dom), so
 * they cannot read React context from the page.
 */
export function SceneHtml({
  children,
  position = [0, 0, 0],
  center = false,
  style,
}: {
  children: ReactNode;
  position?: Vec3;
  /** Centre the content on the point (otherwise its top-left corner sits there). */
  center?: boolean;
  style?: CSSProperties;
  /** Accepted for drei compatibility; labels always sit just above the canvas. */
  zIndexRange?: [number, number];
}) {
  const group = useRef<THREE.Group>(null);
  const gl = useThree((s) => s.gl);
  const connected = useThree((s) => s.events.connected) as HTMLElement | null | undefined;
  const [host] = useState(makeHost);

  useLayoutEffect(() => {
    const parent = (connected ?? gl.domElement.parentNode) as HTMLElement | null;
    if (!parent) return;
    attach(host, parent);
    return () => detach(host);
  }, [gl, connected, host]);

  // Re-render the content after every commit of the scene (cheap: labels are tiny).
  useLayoutEffect(() => {
    if (!host.live) return;
    host.root?.render(
      <div style={{ position: "absolute", transform: center ? "translate3d(-50%,-50%,0)" : undefined, ...style }}>{children}</div>,
    );
  });

  useFrame(({ camera, size }) => {
    const g = group.current;
    if (!g || !host.live) return;
    let shown = true;
    for (let o: THREE.Object3D | null = g; o; o = o.parent) {
      if (!o.visible) {
        shown = false;
        break;
      }
    }
    camera.updateMatrixWorld();
    g.updateWorldMatrix(true, false);
    tmp.setFromMatrixPosition(g.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    if (tmp.z > 0) shown = false; // behind the camera
    tmp.applyMatrix4(camera.projectionMatrix);
    const x = (tmp.x * 0.5 + 0.5) * size.width;
    const y = (-tmp.y * 0.5 + 0.5) * size.height;
    place(host, shown, x, y, size.width, size.height);
  });

  return <group ref={group} position={position} />;
}
