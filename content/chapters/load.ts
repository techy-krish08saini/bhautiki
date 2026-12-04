import "server-only";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { chapterSchema, type Chapter } from "./schema";

const ROOT = path.join(process.cwd(), "content", "chapters");

async function read(cls: string, slug: string): Promise<Chapter | null> {
  let raw: string;
  try {
    raw = await readFile(path.join(ROOT, cls, `${slug}.json`), "utf8");
  } catch {
    return null; // not written yet: the page shows the outline placeholder
  }
  const parsed = chapterSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) {
    // Fail loudly: a broken chapter file should stop the build, not ship.
    const issues = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`content/chapters/${cls}/${slug}.json is invalid:\n${issues}`);
  }
  if (parsed.data.cls !== cls || parsed.data.slug !== slug) {
    throw new Error(`content/chapters/${cls}/${slug}.json: "cls" and "slug" must match the file path`);
  }
  return parsed.data;
}

/** Cached: read once per build and prerendered. */
async function readCached(cls: string, slug: string) {
  "use cache";
  return read(cls, slug);
}

/**
 * Load a chapter file. In development it reads fresh every time so edits
 * to the JSON show up on reload.
 */
export function loadChapter(cls: string, slug: string) {
  return process.env.NODE_ENV === "development" ? read(cls, slug) : readCached(cls, slug);
}

export type ChapterStatus = "ready" | "no-lab" | "outline";

/**
 * Status of every chapter file, for the chapter index: "ready" (text and lab),
 * "no-lab" (text complete, simulation still to build) or "outline". Missing
 * files are left out. Always cached: statuses change only when content is published.
 */
export async function chapterStatuses(): Promise<Record<string, ChapterStatus>> {
  "use cache";
  const out: Record<string, ChapterStatus> = {};
  for (const cls of ["11", "12"]) {
    let files: string[] = [];
    try {
      files = await readdir(path.join(ROOT, cls));
    } catch {
      continue;
    }
    for (const f of files.filter((f) => f.endsWith(".json"))) {
      const raw = JSON.parse(await readFile(path.join(ROOT, cls, f), "utf8"));
      out[`${cls}/${f.replace(/\.json$/, "")}`] = raw.status !== "ready" ? "outline" : raw.sim ? "ready" : "no-lab";
    }
  }
  return out;
}
