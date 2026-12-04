import { RichText, Tex } from "./Tex";

/**
 * A formula with, optionally, the student's current numbers substituted in.
 *
 * <FormulaCard
 *   name="Period of a spring–mass system"
 *   tex="T = 2\pi\sqrt{\dfrac{m}{k}}"
 *   live="T = 2\pi\sqrt{\dfrac{1.00\,\text{kg}}{20.0\,\text{N/m}}} = 1.40\,\text{s}"
 * />
 */
export function FormulaCard({
  name,
  tex,
  live,
  note,
  index,
  tone = "page",
}: {
  name: string;
  tex: string;
  live?: string;
  note?: string;
  /** e.g. "4.2", the NCERT equation number */
  index?: string;
  tone?: "page" | "plate";
}) {
  const plate = tone === "plate";
  return (
    <figure
      className={`grid gap-4 border-t py-6 ${plate ? "border-plate-rule text-plate-fg" : "border-fg"}`}
      aria-label={name}
    >
      <figcaption className="flex items-baseline justify-between gap-4">
        <span className={`label-caps ${plate ? "text-plate-muted" : "text-muted"}`}>{name}</span>
        {index && <span className="num text-micro text-faint">({index})</span>}
      </figcaption>
      <Tex display className="overflow-x-auto overflow-y-hidden text-h5 [&_.katex-display]:m-0 [&_.katex-display]:text-left">
        {tex}
      </Tex>
      {live && (
        <div className={`border-l-2 border-accent pl-4 ${plate ? "" : ""}`}>
          <span className={`label-caps mb-1 block ${plate ? "text-plate-muted" : "text-faint"}`}>
            With your values
          </span>
          <Tex display className="overflow-x-auto overflow-y-hidden text-body [&_.katex-display]:m-0 [&_.katex-display]:text-left">
            {live}
          </Tex>
        </div>
      )}
      {note && (
        <p className={`max-w-[56ch] text-small ${plate ? "text-plate-muted" : "text-muted"}`}>
          <RichText>{note}</RichText>
        </p>
      )}
    </figure>
  );
}
