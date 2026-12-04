import { quantityStyle, type Quantity } from "@/lib/tokens";

/** Short line sample showing how a quantity is drawn (colour + style). */
export function QuantitySwatch({
  quantity,
  dashed = false,
  width = 20,
}: {
  quantity: Quantity;
  dashed?: boolean;
  width?: number;
}) {
  const q = quantityStyle[quantity];
  const w = 1 + q.weight * 1.6;
  return (
    <svg width={width + 6} height="8" viewBox={`0 0 ${width + 6} 8`} aria-hidden className="shrink-0">
      <line
        x1="0"
        y1="4"
        x2={width}
        y2="4"
        stroke={q.css}
        strokeWidth={w}
        strokeDasharray={dashed ? "3 2.5" : undefined}
      />
      <path d={`M${width} 1 L${width + 6} 4 L${width} 7 Z`} fill={q.css} />
    </svg>
  );
}
