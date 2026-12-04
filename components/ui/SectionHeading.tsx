import { RichText } from "./Tex";

/** Numbered section heading: "§ 03 · Interactive lab" over a serif title. */
export function SectionHeading({
  number,
  kicker,
  title,
  intro,
  id,
  titleId,
  as: Tag = "h2",
}: {
  number: number | string;
  kicker: string;
  title: string;
  intro?: string;
  id?: string;
  /** id on the heading itself, for aria-labelledby */
  titleId?: string;
  as?: "h2" | "h3";
}) {
  const n = typeof number === "number" ? String(number).padStart(2, "0") : number;
  return (
    <header id={id} className="editorial-grid scroll-mt-24 gap-y-4 border-t border-fg pt-4">
      <p className="label-caps col-span-12 flex gap-4 text-muted md:col-span-3">
        <span className="num normal-case text-fg">§ {n}</span>
        <span>{kicker}</span>
      </p>
      <div className="col-span-12 grid gap-4 md:col-span-9">
        <Tag id={titleId} className={`parallax parallax-soft ${Tag === "h2" ? "text-h2" : "text-h3"}`}>
          {title}
        </Tag>
        {intro && (
          <p className="max-w-[60ch] text-lead text-muted">
            <RichText>{intro}</RichText>
          </p>
        )}
      </div>
    </header>
  );
}
