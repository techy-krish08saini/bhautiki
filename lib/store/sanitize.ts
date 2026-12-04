import { SECTIONS, type SectionId } from "@/lib/sections";

/**
 * Data saved in localStorage can be edited by hand, left over from an older
 * version, or corrupted. Nothing read from it is trusted: these keep only
 * well-formed entries and drop the rest, so a bad value can never crash a page.
 */

const SECTION_IDS = new Set<string>(SECTIONS.map((s) => s.id));
/** "11/motion-in-a-plane" */
const KEY = /^(11|12)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_CHAPTERS = 64;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const count = (v: unknown, max: number) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;

export type SavedChapter = { done: SectionId[]; quiz?: { score: number; total: number }; visitedAt: number };
export type SavedProgress = { chapters: Record<string, SavedChapter>; lastVisited: string | null };

export function sanitizeProgress(raw: unknown): SavedProgress {
  const out: SavedProgress = { chapters: {}, lastVisited: null };
  if (!isObj(raw)) return out;
  if (isObj(raw.chapters)) {
    let n = 0;
    for (const [key, v] of Object.entries(raw.chapters)) {
      if (n >= MAX_CHAPTERS) break;
      if (!KEY.test(key) || !isObj(v)) continue;
      const done = Array.isArray(v.done)
        ? [...new Set(v.done.filter((d): d is SectionId => typeof d === "string" && SECTION_IDS.has(d)))]
        : [];
      const visitedAt = typeof v.visitedAt === "number" && Number.isFinite(v.visitedAt) && v.visitedAt > 0 ? v.visitedAt : 0;
      const q = v.quiz;
      const quiz =
        isObj(q) && count(q.total, 1000) && count(q.score, 1000) && (q.score as number) <= (q.total as number)
          ? { score: q.score as number, total: q.total as number }
          : undefined;
      out.chapters[key] = quiz ? { done, quiz, visitedAt } : { done, visitedAt };
      n++;
    }
  }
  if (typeof raw.lastVisited === "string" && KEY.test(raw.lastVisited)) out.lastVisited = raw.lastVisited;
  return out;
}

export function sanitizeClass(raw: unknown): "11" | "12" | null {
  if (!isObj(raw)) return null;
  return raw.cls === "11" || raw.cls === "12" ? raw.cls : null;
}
