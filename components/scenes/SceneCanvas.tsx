"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { tierDpr, useCoarsePointer, useDeviceTier } from "@/lib/perf";
import { Cursor, CursorProvider, type CursorMode } from "./Cursor";
import { ResponsiveCamera } from "./ResponsiveCamera";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";

type Vec3 = [number, number, number];

/**
 * The standard 3D plate. Handles:
 * - device tier (pixel ratio, antialias) and adaptive DPR when frames drop
 * - 2D fallback when WebGL is missing
 * - pausing rendering when off screen
 * - orbit controls (wheel zoom is off so page scrolling is never hijacked;
 *   on touch screens rotation is opt-in so the page still scrolls)
 * - the crosshair cursor
 *
 * Import scenes with next/dynamic({ ssr: false }) so three.js is code-split.
 */
export function SceneCanvas({
  label,
  children,
  fallback,
  camera = { position: [6, 4, 8], fov: 35 },
  target = [0, 0, 0],
  orbit = true,
  className = "aspect-[4/3] w-full",
  overlay,
  caption,
  fill = false,
  glass = true,
}: {
  /** Describes the scene for screen readers */
  label: string;
  children: ReactNode;
  fallback?: ReactNode;
  camera?: { position: Vec3; fov?: number; zoom?: number };
  target?: Vec3;
  orbit?: boolean;
  className?: string;
  /** DOM laid over the plate (corner labels, legends) */
  overlay?: ReactNode;
  caption?: string;
  /** Fill the parent's height (pinned scenes) instead of using an aspect ratio */
  fill?: boolean;
  /** Tinted glass panel over the starfield. False for full-bleed scenes (the landing page). */
  glass?: boolean;
}) {
  const tier = useDeviceTier();
  const coarse = useCoarsePointer();
  const wrap = useRef<HTMLDivElement>(null);
  const mode = useRef<CursorMode>("default");
  const [visible, setVisible] = useState(true);
  const [dprCap, setDprCap] = useState<number | null>(null);
  const [touchOrbit, setTouchOrbit] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const base = `relative overflow-hidden text-plate-fg on-plate ${glass ? "border border-plate-rule bg-plate/55" : ""}`;

  if (tier === "pending") {
    return <div className={`${base} ${fill ? "h-full w-full" : className}`} aria-hidden />;
  }

  if (tier === "none") {
    return (
      <figure className={`${base} ${fill ? "h-full w-full" : className}`} aria-label={label}>
        {fallback ?? (
          <p className="label-caps absolute inset-0 grid place-items-center text-plate-muted">
            3D needs WebGL, which this browser has turned off.
          </p>
        )}
      </figure>
    );
  }

  const [lo, hi] = tierDpr[tier];
  const dpr: [number, number] = [lo, dprCap ?? hi];
  const orbitOn = orbit && (!coarse || touchOrbit);

  return (
    <figure className={fill ? "h-full" : "grid gap-2"}>
      <div
        ref={wrap}
        role="img"
        aria-label={label}
        className={`${base} ${fill ? "h-full w-full" : className} ${coarse ? "" : "[&_canvas]:cursor-none"}`}
      >
        <ErrorBoundary
          fallback={(retry) => (
            <div className="absolute inset-0 grid place-items-center gap-3 p-6 text-center">
              {fallback ?? <p className="label-caps text-plate-muted">This 3D scene stopped working.</p>}
              <button type="button" onClick={retry} className="label-caps relative z-10 h-8 border border-plate-rule px-3 text-plate-muted hover:text-plate-fg">
                Reload scene
              </button>
            </div>
          )}
        >
        <CursorProvider value={{ setMode: (m) => (mode.current = m) }}>
          <Canvas
            flat
            dpr={dpr}
            frameloop={visible ? "always" : "never"}
            camera={{ position: camera.position, fov: camera.fov ?? 35, near: 0.05, far: 500 }}
            gl={{ antialias: tier !== "low", powerPreference: "high-performance", alpha: true }}
            style={{ touchAction: orbitOn ? "none" : "pan-y" }}
          >
            <PerformanceMonitor
              onDecline={() => setDprCap((c) => Math.max(1, (c ?? hi) - 0.5))}
              flipflops={3}
              onFallback={() => setDprCap(1)}
            />
            {/* Pinned scenes sit in tall panels: frame them squarer than a 4:3 plate so they are not shrunk to half size. */}
            <ResponsiveCamera composedAspect={fill ? 1.25 : 4 / 3} />
            <Suspense fallback={null}>{children}</Suspense>
            {orbit && (
              <OrbitControls
                makeDefault
                enabled={orbitOn}
                target={target}
                enablePan={false}
                enableZoom={false}
                enableDamping
                dampingFactor={0.08}
                rotateSpeed={0.6}
                minPolarAngle={0.15}
                maxPolarAngle={Math.PI / 2 + 0.3}
              />
            )}
          </Canvas>
        </CursorProvider>
        </ErrorBoundary>
        <Cursor container={wrap} modeRef={mode} />
        {overlay}
        {orbit && coarse && (
          <button
            type="button"
            onClick={() => setTouchOrbit((v) => !v)}
            aria-pressed={touchOrbit}
            className={`label-caps absolute right-2 bottom-2 z-10 h-8 border px-3 ${
              touchOrbit ? "border-paper bg-paper text-ink" : "border-plate-rule text-plate-muted"
            }`}
          >
            {touchOrbit ? "Rotating" : "Rotate"}
          </button>
        )}
      </div>
      {caption && <figcaption className="text-micro text-muted">{caption}</figcaption>}
    </figure>
  );
}
