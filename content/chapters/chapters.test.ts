import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import katex from "katex";
import { describe, expect, it } from "vitest";
import { chapterSchema } from "./schema";
import { findChapter } from "../syllabus";
import { SIM_IDS } from "../../components/simulations/ids";

/**
 * Checks every chapter file before it can reach the site:
 * schema, file name, syllabus entry, simulation id, and that every piece of
 * TeX renders. Run with `npm test` after editing content.
 */
const ROOT = path.join(__dirname);
const files = ["11", "12"].flatMap((cls) => {
  try {
    return readdirSync(path.join(ROOT, cls))
      .filter((f) => f.endsWith(".json"))
      .map((f) => ({ cls, slug: f.replace(/\.json$/, ""), file: path.join(ROOT, cls, f) }));
  } catch {
    return [];
  }
});

/** Every TeX fragment in a value: whole "tex" fields and $…$ inside text. */
function texFragments(v: unknown, key = ""): string[] {
  if (typeof v === "string") {
    if (key === "tex") return [v];
    return [...v.matchAll(/\$\$([^$]+)\$\$|\$([^$]+)\$/g)].map((m) => m[1] ?? m[2]);
  }
  if (Array.isArray(v)) return v.flatMap((x) => texFragments(x));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => texFragments(x, k));
  return [];
}

describe.each(files)("content/chapters/$cls/$slug.json", ({ cls, slug, file }) => {
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const parsed = chapterSchema.safeParse(raw);

  it("matches the schema", () => {
    expect(parsed.error?.issues ?? []).toEqual([]);
  });

  it("matches its file path and the syllabus", () => {
    expect(raw.cls).toBe(cls);
    expect(raw.slug).toBe(slug);
    expect(findChapter(cls, slug)).not.toBeNull();
  });

  it("names a registered simulation", () => {
    if (raw.sim !== null && raw.sim !== undefined) expect(SIM_IDS).toContain(raw.sim);
  });

  it("has TeX that renders", () => {
    for (const tex of texFragments(raw)) {
      expect(() => katex.renderToString(tex, { throwOnError: true, strict: "ignore" }), tex).not.toThrow();
    }
  });
});

it("finds at least one chapter file", () => {
  expect(files.length).toBeGreaterThan(0);
});
