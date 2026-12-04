import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "outline" | "ghost";

const styles: Record<Variant, string> = {
  primary: "bg-fg text-bg hover:bg-accent hover:text-paper",
  outline: "border border-rule-strong text-fg hover:border-fg",
  ghost: "text-muted hover:text-fg",
};

export function Button({
  variant = "outline",
  size = "md",
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }) {
  const pad = size === "sm" ? "h-8 px-3" : "h-10 px-4";
  return (
    <button
      type="button"
      {...rest}
      className={`label-caps inline-flex items-center gap-2 rounded-xs transition-colors duration-200 disabled:pointer-events-none disabled:opacity-40 ${pad} ${styles[variant]} ${className}`}
    />
  );
}
