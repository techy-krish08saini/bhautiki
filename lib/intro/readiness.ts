/**
 * What the intro waits for. Every task is a real signal from the browser or
 * the app, never a timer pretending to load. Optional tasks that fail or stall
 * are marked "skipped" after a timeout, so the site is never blocked.
 */

export type TaskId = "page" | "fonts" | "cosmos" | "scenes";
export type TaskState = "pending" | "done" | "skipped";
export type Tasks = Record<TaskId, TaskState>;

export const TASKS: { id: TaskId; label: string; weight: number; timeout: number }[] = [
  // window "load": every script, style sheet and image the page asked for has arrived
  { id: "page", label: "Loading the page", weight: 0.35, timeout: 25000 },
  // the web fonts used for the brand and the text are ready to draw
  { id: "fonts", label: "Setting the type", weight: 0.15, timeout: 8000 },
  // the black hole's shader has compiled and drawn its first frames
  { id: "cosmos", label: "Bending light around the black hole", weight: 0.3, timeout: 15000 },
  // the site's own 3D code (three.js scenes) has been fetched
  { id: "scenes", label: "Preparing the physics scenes", weight: 0.2, timeout: 20000 },
];

export const initialTasks = (): Tasks => ({ page: "pending", fonts: "pending", cosmos: "pending", scenes: "pending" });

/** 0–1: the weight of every task that has finished (or given up). */
export const progressOf = (t: Tasks) => TASKS.reduce((a, k) => a + (t[k.id] === "pending" ? 0 : k.weight), 0);

export const isReady = (t: Tasks) => TASKS.every((k) => t[k.id] !== "pending");

/** What the progress line says: the first task still running, or what was skipped. */
export function statusLine(t: Tasks) {
  const next = TASKS.find((k) => t[k.id] === "pending");
  if (next) return next.label;
  return t.cosmos === "skipped" ? "Ready (3D view unavailable on this device)" : "Your universe is ready";
}

/**
 * The number shown never runs ahead of the real progress, and only eases
 * towards it, so it cannot reach 100 before every task is finished.
 */
export function easeShown(shown: number, real: number, dt: number) {
  if (shown >= real) return real;
  return Math.min(real, shown + Math.max(0.002, (real - shown) * Math.min(1, dt * 4)));
}
