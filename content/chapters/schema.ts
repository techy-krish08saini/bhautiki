import { z } from "zod";

/**
 * The shape of a chapter file: content/chapters/<class>/<slug>.json
 *
 * Every text field accepts inline maths: "$v = u + at$". Use $$…$$ for a
 * display equation and **…** for bold. TeX backslashes must be doubled in
 * JSON: "$\\theta$".
 *
 * Sections may be left empty while a chapter is being written
 * (status "outline"); the page then shows that section as "to be written".
 */

const text = z.string().min(1);

const step = z.object({
  /** One line of maths */
  tex: text,
  /** Why the step is allowed, in one short sentence */
  why: text,
});

const conceptStep = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, "use lowercase-kebab ids"),
  title: text,
  body: text,
  /**
   * State the 3D scene should show at this step. The keys are defined by
   * the simulation (see components/simulations/<sim>/Concept.tsx).
   */
  scene: z.record(z.string(), z.union([z.number(), z.boolean(), z.string()])).default({}),
});

const formula = z.object({
  name: text,
  tex: text,
  note: z.string().optional(),
  derivation: z.object({ title: text, steps: z.array(step).min(1) }).optional(),
});

const mistake = z.object({
  kind: z.enum(["mistake", "trap"]).default("mistake"),
  title: text,
  wrong: text,
  right: text,
  why: z.string().optional(),
});

const solved = z.object({
  prompt: text,
  given: z.array(text).default([]),
  steps: z.array(step).min(1),
  answer: text,
});

const practice = z.object({
  prompt: text,
  given: z.array(text).optional(),
  answer: z.number(),
  unit: z.string().optional(),
  /** Relative tolerance, default 0.02 (2 %) */
  tolerance: z.number().positive().max(0.2).optional(),
  hint: z.string().optional(),
  solution: z.array(step).min(1),
});

const mcq = z
  .object({
    type: z.literal("mcq"),
    prompt: text,
    options: z.array(text).min(2).max(5),
    answer: z.number().int().min(0),
    explain: text,
  })
  .refine((q) => q.answer < q.options.length, { message: "answer index is out of range" });

const numerical = z.object({
  type: z.literal("numerical"),
  prompt: text,
  answer: z.number(),
  unit: z.string().optional(),
  tolerance: z.number().positive().max(0.2).optional(),
  explain: text,
});

export const chapterSchema = z
  .object({
    /** Must match the file's folder and name */
    cls: z.enum(["11", "12"]),
    slug: z.string(),
    /** "outline" chapters may have empty sections */
    status: z.enum(["outline", "ready"]),
    /** Simulation id from components/simulations/registry.ts, or null */
    sim: z.string().nullable().default(null),

    hook: z.object({ question: text, body: text }),
    concept: z.object({ intro: z.string().optional(), steps: z.array(conceptStep).default([]) }),
    lab: z.object({ intro: z.string().optional(), tasks: z.array(text).default([]) }),
    formulas: z.array(formula).default([]),
    mistakes: z.array(mistake).default([]),
    solved: z.array(solved).default([]),
    practice: z.array(practice).default([]),
    quiz: z.array(z.discriminatedUnion("type", [mcq, numerical])).default([]),
    summary: z.object({ points: z.array(text).default([]), answer: z.string().optional() }),
  })
  .superRefine((c, ctx) => {
    if (c.status !== "ready") return;
    const need: [string, number, number][] = [
      ["concept.steps", c.concept.steps.length, 3],
      ["formulas", c.formulas.length, 1],
      ["mistakes", c.mistakes.length, 2],
      ["solved", c.solved.length, 1],
      ["practice", c.practice.length, 1],
      ["quiz", c.quiz.length, 5],
      ["summary.points", c.summary.points.length, 3],
    ];
    for (const [path, n, min] of need) {
      if (n < min) ctx.addIssue({ code: "custom", message: `a ready chapter needs at least ${min} ${path}`, path: path.split(".") });
    }
    if (!c.quiz.some((q) => q.type === "numerical")) {
      ctx.addIssue({ code: "custom", message: "the quick check needs one numerical question", path: ["quiz"] });
    }
    if (!c.summary.answer) {
      ctx.addIssue({ code: "custom", message: "a ready chapter answers its hook question in summary.answer", path: ["summary", "answer"] });
    }
  });

export type Chapter = z.infer<typeof chapterSchema>;
export type ConceptStep = Chapter["concept"]["steps"][number];
