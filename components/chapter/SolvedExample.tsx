import { RichText, Tex } from "@/components/ui/Tex";
import type { Chapter } from "@/content/chapters/schema";

/** A worked numerical, shown in full: given, each step with its reason, answer. */
export function SolvedExample({ ex, index }: { ex: Chapter["solved"][number]; index: number }) {
  return (
    <article className="grid gap-6 border-t border-fg pt-6">
      <span className="label-caps text-muted">Solved example {index + 1}</span>
      <p className="max-w-[60ch] font-serif text-h5">
        <RichText>{ex.prompt}</RichText>
      </p>
      {ex.given.length > 0 && (
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          <dt className="label-caps w-full text-faint">Given</dt>
          {ex.given.map((g) => (
            <dd key={g} className="text-small">
              <RichText>{g}</RichText>
            </dd>
          ))}
        </dl>
      )}
      <ol className="grid">
        {ex.steps.map((s, i) => (
          <li
            key={i}
            className="grid grid-cols-[32px_1fr] gap-x-4 gap-y-1 border-t border-rule py-4 md:grid-cols-[32px_minmax(0,1.2fr)_minmax(0,1fr)] md:gap-x-8"
          >
            <span className="num pt-1 text-micro text-faint">{String(i + 1).padStart(2, "0")}</span>
            <Tex display className="overflow-x-auto [&_.katex-display]:m-0 [&_.katex-display]:text-left">
              {s.tex}
            </Tex>
            <p className="col-start-2 text-small text-muted md:col-start-3">
              <RichText>{s.why}</RichText>
            </p>
          </li>
        ))}
      </ol>
      <p className="border-l-2 border-accent pl-4">
        <span className="label-caps mb-1 block text-accent-text">Answer</span>
        <span className="text-lead">
          <RichText>{ex.answer}</RichText>
        </span>
      </p>
    </article>
  );
}

/** Shown in place of a section an outline chapter hasn't filled in yet. */
export function ToBeWritten({ what }: { what: string }) {
  return (
    <p className="border border-dashed border-rule-strong px-6 py-8 text-small text-muted">
      <span className="label-caps mr-3 text-faint">To be written</span>
      {what}
    </p>
  );
}
