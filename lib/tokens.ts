/**
 * Design tokens for code that cannot read CSS variables (Three.js materials, canvas).
 * Keep in sync with app/globals.css.
 */
export const palette = {
  ink: "#12151c",
  paper: "#f3eee4",
  vermilion: "#e2492f",
  cobalt: "#3e7cb1",
} as const;

/** Scene-only neutrals: mixes of paper on ink, for grids and faint guides. */
export const plate = {
  bg: palette.ink,
  fg: palette.paper,
  muted: "#9a9a99",
  rule: "#33363c",
  faint: "#24272e",
} as const;

/**
 * How physical quantities are drawn. Colour and line style together, so the
 * meaning survives colour-blindness and black-and-white printing.
 *
 * - Force and acceleration share vermilion on purpose: a = F/m, same direction.
 * - Velocity is cobalt.
 * - Fields and positions are paper (neutral), thinner.
 * - Any component of a vector is dashed, in its parent's colour.
 */
export type Quantity =
  | "force"
  | "acceleration"
  | "velocity"
  | "field"
  | "position"
  | "neutral";

export const quantityStyle: Record<
  Quantity,
  { color: string; weight: number; label: string; css: string }
> = {
  force: { color: palette.vermilion, weight: 1.0, label: "Force", css: "var(--vermilion)" },
  acceleration: { color: palette.vermilion, weight: 0.6, label: "Acceleration", css: "var(--vermilion)" },
  velocity: { color: palette.cobalt, weight: 0.8, label: "Velocity", css: "var(--cobalt)" },
  field: { color: palette.paper, weight: 0.45, label: "Field", css: "var(--fg)" },
  position: { color: palette.paper, weight: 0.6, label: "Position", css: "var(--fg)" },
  neutral: { color: plate.muted, weight: 0.5, label: "Guide", css: "var(--fg-muted)" },
};

/** 8px spacing system, in px. Tailwind: p-1 = 4, p-2 = 8, p-4 = 16 … */
export const space = [0, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192] as const;
