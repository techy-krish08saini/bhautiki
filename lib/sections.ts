/**
 * The seven sections every chapter page has, in order. Plain data, safe to
 * import from server and client components alike.
 */
export const SECTIONS = [
  { id: "hook", label: "Question" },
  { id: "concept", label: "Concept" },
  { id: "lab", label: "Lab" },
  { id: "formulas", label: "Formulas" },
  { id: "mistakes", label: "Mistakes" },
  { id: "practice", label: "Practice" },
  { id: "check", label: "Quick check" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

/** "11/motion-in-a-plane" */
export const chapterKey = (cls: string, slug: string) => `${cls}/${slug}`;
