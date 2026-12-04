import { RichText } from "./Tex";

/**
 * A common mistake or a CBSE exam trap. The wrong idea is stated plainly,
 * then corrected. Never just "be careful".
 */
export function MistakeNote({
  kind = "mistake",
  title,
  wrong,
  right,
  why,
}: {
  kind?: "mistake" | "trap";
  title: string;
  wrong: string;
  right: string;
  why?: string;
}) {
  return (
    <article className="grid gap-4 border-t border-rule py-6 md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] md:gap-8">
      <header className="grid content-start gap-2">
        <span className="label-caps text-accent-text">{kind === "trap" ? "Exam trap" : "Common mistake"}</span>
        <h4 className="text-h5">{title}</h4>
      </header>
      <div className="grid gap-4">
        <p className="grid grid-cols-[72px_1fr] gap-4 text-body">
          <span className="label-caps pt-1 text-faint">Wrong</span>
          <span className="text-muted line-through decoration-accent decoration-1">
            <RichText>{wrong}</RichText>
          </span>
        </p>
        <p className="grid grid-cols-[72px_1fr] gap-4 text-body">
          <span className="label-caps pt-1 text-faint">Right</span>
          <span>
            <RichText>{right}</RichText>
          </span>
        </p>
        {why && (
          <p className="grid grid-cols-[72px_1fr] gap-4 text-small text-muted">
            <span className="label-caps pt-0.5 text-faint">Why</span>
            <span>
              <RichText>{why}</RichText>
            </span>
          </p>
        )}
      </div>
    </article>
  );
}
