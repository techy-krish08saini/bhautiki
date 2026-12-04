# Bhautiki

Physics for CBSE Class 11 and 12. Each NCERT chapter is taught through a 3D
scene and an interactive lab computed from the real formulas.

**Live:** https://bhautiki.vercel.app

## What's inside

- **28 chapters**, all of the NCERT Class 11 and 12 physics syllabus. Each one has a
  real-life question, a scroll-driven 3D concept sequence, an interactive lab,
  formulas with derivations, common mistakes, solved and practice problems,
  and a quiz.
- **28 simulations**, computed from the real equations: projectiles, orbits,
  springs, banked roads, fluids, gas pistons, electric fields, circuits, LCR,
  EM waves, Young's double slit, the photoelectric effect, Bohr's atom,
  nuclear decay, diodes and more.
- **A cinematic intro.** A ray-marched black hole with real gravitational lensing
  leads into a particle journey through seven topics, then the class choice.
  It is skippable, plays once per browser session, and falls back for
  reduced motion and browsers without WebGL. Replay it at `/?intro`.
- **Progress tracking** in the browser. There are no accounts and no data
  leaves the device.
- **Accessible and fast:** keyboard-driven labs, reduced-motion support,
  adaptive 3D quality on phones.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # physics models + every chapter file
npm run build
```

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind 4 ·
React Three Fiber + drei · GSAP ScrollTrigger + Lenis · Zustand · KaTeX · Zod.

## Where things live

```
app/                      routes: / (landing), /chapters, /chapters/[cls]/[slug], /kit
components/intro/         the loading intro: black hole shader, topic montage, class cards
lib/intro/                intro timeline state, readiness tasks, geodesic maths (tested)
components/ui/            Slider, FormulaCard, Derivation, LiveGraph, QuickCheck, TryIt …
components/scenes/        SceneCanvas, PinnedScene, VectorArrow, Axes, Label3D
components/simulations/   one folder per simulation + registry.tsx
components/chapter/       the chapter template (sections, sidebar)
content/syllabus.ts       the 28 chapters: number, title, hook question, study time
content/chapters/         one JSON file per chapter, and its schema
lib/                      tokens, motion, device tier, sim store, progress store
```

The design kit at `/kit` shows every component and token.

## Adding a chapter

A chapter is one JSON file. No code changes are needed unless it needs a new
simulation.

1. Create `content/chapters/<class>/<slug>.json`. The slug must match
   `content/syllabus.ts`, e.g. `content/chapters/11/waves.json`.
2. Copy the shape of `content/chapters/11/oscillations.json`. The full
   specification, with comments, is `content/chapters/schema.ts`.
3. Start with `"status": "outline"`. Empty sections show as "to be written".
   Switch to `"ready"` when every section is filled. The schema then requires
   at least 3 concept steps, 1 formula, 2 mistakes, 1 solved example,
   1 practice problem, 5 quiz questions (one numerical), 3 summary points
   and an answer to the hook question.
4. Run `npm test`. It checks the schema, the file name, the simulation id and
   that every piece of maths renders.

### Writing content

- Maths goes inline as `$v = u + at$`, display maths as `$$…$$`, bold as `**…**`.
- In JSON, double every backslash: `"$\\theta$"`, `"\\dfrac{m}{k}"`.
- Write like a teacher: short sentences, one idea each. No filler.
- The page has seven sections in this order. Each JSON key fills one:

| § | Section | JSON key | Notes |
|---|---|---|---|
| 1 | The question | `hook` | A real-life question. It is answered again in `summary.answer`. |
| 2 | Concept | `concept.steps` | Each step is one idea. `scene` sets what the 3D scene shows (see below). |
| 3 | Lab | `sim`, `lab.tasks` | Tasks guide the student: "Double the mass. What happens to $T$?" |
| 4 | Formulas | `formulas` | Hidden until the lab is used. Add a `derivation` where it helps. |
| 5 | Mistakes | `mistakes` | State the wrong idea plainly, then the right one. `kind: "trap"` for exam traps. |
| 6 | Practice | `solved`, `practice` | Solved examples show every step. Practice answers are checked within 2 % (`tolerance`). |
| 7 | Quick check | `quiz`, `summary` | Four MCQs and one numerical. `answer` is the index of the right option, from 0. |

### Concept steps and the scene

`"sim": "spring"` picks a simulation from `components/simulations/registry.tsx`.
Each concept step's `scene` object sets that simulation's state while the step
is on screen. The keys each simulation accepts are documented at the top of its
`Concept.tsx`. For example, the spring accepts `mode` (`rest`, `pull`,
`release`), `mass`, `k`, `amplitude`, `velocity`, `force`.

## Adding a simulation

1. Create `components/simulations/<id>/`:
   - `model.ts`: the physics as pure functions. Comment each formula with its
     units. Add `model.test.ts` checking it against known results.
   - `Scene.tsx`: the 3D view, with a 2D fallback for devices without WebGL.
   - `Lab.tsx`: sliders, layers, readouts and graphs, using `createSimStore`
     and `useSimLoop`. Wrap it in `<LabFrame>`.
   - `Concept.tsx`: the scroll-driven scene; document its `scene` keys at the top.
2. Add the id to `components/simulations/ids.ts` and register it in `registry.tsx`.

Rules: every simulation computes from the real equations, has at least two
variables to change, has play/pause, slow motion and reset, and shows the
live formula with the student's numbers.

## Accessibility and performance

- `prefers-reduced-motion`: scroll sequences show fixed diagrams; smooth scrolling is off.
- Every slider has a label, unit and spoken value. Labs work from the keyboard:
  Space pauses, S slows time, R resets. On chapter pages, `[` and `]` move between sections.
- 3D scenes are code-split per chapter, pause when off screen, and lower
  their pixel ratio when frames drop. Phones get a lower quality tier.
- Progress is stored in the browser (localStorage). There are no accounts.

## Security

The site is static and has no server-side input, accounts or database.

- `next.config.ts` sends security headers on every response: a Content
  Security Policy that only allows the site's own scripts, styles and fonts;
  HSTS; `X-Frame-Options: DENY`; `nosniff`; a strict referrer policy; and a
  Permissions-Policy that turns off camera, microphone and location.
- `proxy.ts` returns a real 404 for unknown chapter URLs. Chapter files are
  only read for chapters listed in `content/syllabus.ts`.
- Everything read back from localStorage is validated (`lib/store/sanitize.ts`).
  Tampered or corrupt data is dropped instead of crashing a page.
- Error boundaries contain crashes: a failing 3D scene is replaced on its
  own, and a failing intro gets out of the way. `app/error.tsx` and
  `app/global-error.tsx` never show error details.
- KaTeX runs with `trust: false`.

## Checks

GitHub Actions (`.github/workflows/ci.yml`) runs type checking, lint, tests and
a production build on every push and pull request.

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

## Deploying

Hosted on Vercel at https://bhautiki.vercel.app. Pushes to `main` deploy to
production; pull requests get preview URLs.

## License

Copyright © 2026 Krish Saini. All rights reserved. The source is public to
read; it is not licensed for reuse or redistribution without permission.
