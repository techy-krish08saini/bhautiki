/**
 * Every concept step's "scene" settings must be ones its simulation actually
 * reads, with the right type. A misspelt key or a number given as text is
 * silently ignored by the scene, so it would never show up as an error.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..", "..");
const simDir = join(root, "components", "simulations");

type Kind = "number" | "string" | "boolean" | "any";

/** Keys a Concept reads, from num(…, "k"), str(…, "k"), bool(…, "k") and s.k / sc.k (read directly). */
function keysRead(sim: string): Map<string, Kind> {
  const src = readFileSync(join(simDir, sim, "Concept.tsx"), "utf8");
  const out = new Map<string, Kind>();
  for (const m of src.matchAll(/\b(num|str|bool)\(\s*\w+\s*,\s*"(\w+)"/g)) {
    const kind = m[1] === "num" ? "number" : m[1] === "str" ? "string" : "boolean";
    const prev = out.get(m[2]);
    out.set(m[2], prev && prev !== kind ? "any" : kind);
  }
  for (const m of src.matchAll(/\b(?:s|sc)\.(\w+)|\b(?:s|sc)\["(\w+)"\]/g)) out.set(m[1] ?? m[2], "any");
  return out;
}

const chapters = ["11", "12"].flatMap((cls) =>
  readdirSync(join(root, "content", "chapters", cls))
    .filter((f) => f.endsWith(".json"))
    .map((f) => ({ file: `${cls}/${f}`, data: JSON.parse(readFileSync(join(root, "content", "chapters", cls, f), "utf8")) })),
);

describe("concept scene settings", () => {
  for (const { file, data } of chapters) {
    if (!data.sim) continue;
    it(`${file} only uses settings that ${data.sim} reads`, () => {
      const known = keysRead(data.sim);
      const problems: string[] = [];
      for (const step of data.concept.steps) {
        for (const [k, v] of Object.entries(step.scene ?? {})) {
          const kind = known.get(k);
          if (!kind) problems.push(`${step.id}: unknown key "${k}"`);
          else if (kind !== "any" && typeof v !== kind) problems.push(`${step.id}: "${k}" should be a ${kind}, got ${JSON.stringify(v)}`);
        }
      }
      expect(problems).toEqual([]);
    });
  }

  for (const { file, data } of chapters) {
    if (!data.sim) continue;
    // The modes each Concept documents in its header ( *   mode   "a" | "b" … )
    const doc = readFileSync(join(simDir, data.sim, "Concept.tsx"), "utf8").match(/\*\s+mode\s+([^\n]+)/);
    if (!doc) continue;
    const modes = new Set([...doc[1].matchAll(/"([\w-]+)"/g)].map((m) => m[1]));
    it(`${file} only uses ${data.sim}'s modes (${[...modes].join(", ")})`, () => {
      const bad = data.concept.steps.filter((st: { scene?: { mode?: string } }) => st.scene?.mode && !modes.has(st.scene.mode)).map((st: { id: string; scene: { mode: string } }) => `${st.id}: ${st.scene.mode}`);
      expect(bad).toEqual([]);
    });
  }

  it("every chapter has a simulation", () => {
    expect(chapters.filter((c) => !c.data.sim).map((c) => c.file)).toEqual([]);
  });
});
