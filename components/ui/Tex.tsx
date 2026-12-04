import katex from "katex";
import { Fragment, type ReactNode } from "react";

/** Renders TeX with KaTeX. Works on the server, so equations ship as HTML. */
export function Tex({
  children,
  display = false,
  className,
}: {
  children: string;
  display?: boolean;
  className?: string;
}) {
  const html = katex.renderToString(children, {
    displayMode: display,
    throwOnError: false,
    output: "htmlAndMathml",
    strict: "ignore",
    // Never allow \href, \url, \htmlClass etc. to emit links or attributes, and cap macro expansion
    trust: false,
    maxExpand: 1000,
    maxSize: 20,
  });
  const Tag = display ? "div" : "span";
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

/**
 * Prose with inline maths: "$v = u + at$ holds only when $a$ is constant."
 * $$…$$ renders as a display equation. **bold** is supported.
 * Used for every text field in chapter content.
 */
export function RichText({ children, className }: { children: string; className?: string }) {
  const parts: ReactNode[] = [];
  const re = /\$\$([^$]+)\$\$|\$([^$]+)\$|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(children))) {
    if (m.index > last) parts.push(<Fragment key={i++}>{children.slice(last, m.index)}</Fragment>);
    if (m[1]) parts.push(<Tex key={i++} display>{m[1]}</Tex>);
    else if (m[2]) parts.push(<Tex key={i++}>{m[2]}</Tex>);
    else if (m[3]) parts.push(<strong key={i++} className="font-semibold">{m[3]}</strong>);
    last = re.lastIndex;
  }
  if (last < children.length) parts.push(<Fragment key={i++}>{children.slice(last)}</Fragment>);
  return <span className={className}>{parts}</span>;
}
