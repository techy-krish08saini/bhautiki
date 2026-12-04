import type { ReactNode } from "react";

/**
 * Small line drawings, one per chapter, like figures in a textbook margin.
 * 48 × 48 grid, 1.25 px strokes in the current text colour. The single
 * accent element (class "a") marks the quantity the chapter is about.
 */
const A = "a"; // accent stroke
const AF = "af"; // accent fill

const sine = (x0: number, x1: number, y: number, amp: number, waves: number, phase = 0) =>
  Array.from({ length: 41 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / 40;
    return `${x.toFixed(1)},${(y - amp * Math.sin(phase + (2 * Math.PI * waves * i) / 40)).toFixed(1)}`;
  }).join(" ");

const GLYPHS: Record<string, ReactNode> = {
  // ---------------- Class 11 ----------------
  "units-and-measurement": (
    <>
      <rect x="6" y="20" width="36" height="10" />
      {[10, 14, 18, 22, 26, 30, 34, 38].map((x, i) => (
        <line key={x} x1={x} y1="20" x2={x} y2={i % 2 ? 23 : 25} />
      ))}
      <path className={A} d="M10 14 V36 M38 14 V36 M10 16 H38" />
    </>
  ),
  "motion-in-a-straight-line": (
    <>
      <line x1="4" y1="30" x2="44" y2="30" />
      {[6, 9, 14, 21, 30].map((x) => (
        <circle key={x} cx={x} cy="30" r="1.6" className={AF} />
      ))}
      <path className={A} d="M30 22 H42 M39 19.5 L42 22 L39 24.5" />
    </>
  ),
  "motion-in-a-plane": (
    <>
      <line x1="4" y1="40" x2="44" y2="40" />
      <path d="M6 40 Q24 2 42 40" strokeDasharray="2 2.5" />
      <path className={A} d="M6 40 L16 26 M12.4 26.4 L16 26 L15.6 29.6" />
    </>
  ),
  "laws-of-motion": (
    <>
      <path d="M4 40 H44 L4 16" />
      <rect x="18" y="20" width="9" height="9" transform="rotate(-31 22 25)" />
      <path className={A} d="M22.5 25 V37 M20 34.5 L22.5 37 L25 34.5" />
    </>
  ),
  "work-energy-and-power": (
    <>
      <path d="M4 40 C12 40 14 12 24 12 C34 12 36 32 44 32" />
      <circle cx="24" cy="9" r="3" className={AF} />
      <path className={A} d="M24 16 V28 M21.5 25.5 L24 28 L26.5 25.5" strokeDasharray="0" />
    </>
  ),
  "system-of-particles-and-rotational-motion": (
    <>
      <circle cx="24" cy="24" r="14" />
      <line x1="24" y1="24" x2="38" y2="24" />
      <circle cx="24" cy="24" r="1.6" className={AF} />
      <path className={A} d="M34 10 A18 18 0 0 1 42 22 M42.2 18 L42 22 L38.6 20.6" />
    </>
  ),
  gravitation: (
    <>
      <ellipse cx="24" cy="24" rx="18" ry="12" />
      <circle cx="14" cy="24" r="3" />
      <circle cx="42" cy="24" r="2" className={AF} />
      <path className={A} d="M40 24 H19" strokeDasharray="2 2" />
    </>
  ),
  "mechanical-properties-of-solids": (
    <>
      <path d="M6 42 V6 M6 42 H44" />
      <path d="M6 42 L22 18 C28 12 34 12 42 14" />
      <circle className={AF} cx="22" cy="18" r="2" />
    </>
  ),
  "mechanical-properties-of-fluids": (
    <>
      <path d="M10 6 V42 H38 V6" />
      <path d="M10 14 H38" strokeDasharray="2 2" />
      <path className={A} d="M30 20 H36 M30 28 H36 M30 36 H36" />
      <path className={A} d="M34 18.5 L36 20 L34 21.5 M34 26.5 L36 28 L34 29.5 M34 34.5 L36 36 L34 37.5" />
    </>
  ),
  "thermal-properties-of-matter": (
    <>
      <path d="M21 8 a3 3 0 0 1 6 0 V30 a6 6 0 1 1 -6 0 Z" />
      <line className={A} x1="24" y1="16" x2="24" y2="34" />
      <circle className={AF} cx="24" cy="35" r="3.2" />
      {[12, 16, 20, 24].map((y) => (
        <line key={y} x1="29" y1={y} x2="32" y2={y} />
      ))}
    </>
  ),
  thermodynamics: (
    <>
      <path d="M6 42 V6 M6 42 H44" />
      <path d="M14 14 H36 V34 H14 Z" />
      <path className={A} d="M14 14 H36 M31 11.5 L34 14 L31 16.5" />
      <path d="M20 31.5 L17 34 L20 36.5" />
    </>
  ),
  "kinetic-theory": (
    <>
      <rect x="6" y="6" width="36" height="36" />
      {[
        [14, 16],
        [30, 12],
        [20, 30],
        [34, 32],
        [12, 36],
        [26, 22],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" />
      ))}
      <circle className={AF} cx="26" cy="22" r="1.8" />
      <path className={A} d="M27.5 21 L37 15 M33.6 14.6 L37 15 L35.6 18" />
    </>
  ),
  oscillations: (
    <>
      <line x1="14" y1="6" x2="34" y2="6" />
      <line x1="24" y1="6" x2="34" y2="34" />
      <path d="M24 6 V36" strokeDasharray="2 2.5" />
      <path d="M14 33 A28 28 0 0 0 34 33" strokeDasharray="2 2.5" />
      <circle className={AF} cx="34.5" cy="35" r="3" />
    </>
  ),
  waves: (
    <>
      <line x1="4" y1="24" x2="44" y2="24" />
      <polyline points={sine(4, 44, 24, 10, 2)} />
      <path className={A} d="M4 40 H24 M4 37 V43 M24 37 V43" />
    </>
  ),

  // ---------------- Class 12 ----------------
  "electric-charges-and-fields": (
    <>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <line key={i} x1={24 + 7 * Math.cos(a)} y1={24 + 7 * Math.sin(a)} x2={24 + 19 * Math.cos(a)} y2={24 + 19 * Math.sin(a)} />
        );
      })}
      <circle className={AF} cx="24" cy="24" r="4" />
    </>
  ),
  "electrostatic-potential-and-capacitance": (
    <>
      <line className={A} x1="16" y1="8" x2="16" y2="40" strokeWidth="2.25" />
      <line x1="32" y1="8" x2="32" y2="40" strokeWidth="2.25" />
      {[14, 20, 26, 32].map((y) => (
        <path key={y} d={`M18 ${y} H30 M28 ${y - 1.5} L30 ${y} L28 ${y + 1.5}`} />
      ))}
    </>
  ),
  "current-electricity": (
    <>
      <path d="M8 24 V10 H40 V38 H8 V30" />
      <path d="M4 24 H12 M6 30 H10" strokeWidth="1.75" />
      <polyline points="16,10 18,6 22,14 26,6 30,14 32,10" fill="var(--bg)" />
      <path className={A} d="M40 20 V28 M37.5 25.5 L40 28 L42.5 25.5" />
    </>
  ),
  "moving-charges-and-magnetism": (
    <>
      {[10, 24, 38].flatMap((x) =>
        [10, 24, 38].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="0.9" />),
      )}
      <circle cx="24" cy="24" r="12" strokeDasharray="2 2.5" />
      <circle className={AF} cx="36" cy="24" r="2.4" />
      <path className={A} d="M36 21 V13 M33.5 15.5 L36 13 L38.5 15.5" />
    </>
  ),
  "magnetism-and-matter": (
    <>
      <rect x="12" y="20" width="24" height="8" />
      <rect className={AF} x="12" y="20" width="12" height="8" />
      <path d="M36 22 C46 10 2 10 12 22 M36 26 C46 38 2 38 12 26" />
    </>
  ),
  "electromagnetic-induction": (
    <>
      {[20, 24, 28, 32].map((x) => (
        <ellipse key={x} cx={x} cy="24" rx="2.5" ry="10" />
      ))}
      <rect x="4" y="21" width="10" height="6" className={AF} />
      <path className={A} d="M6 15 H14 M11.5 12.5 L14 15 L11.5 17.5" />
      <path d="M32 14 H42 V34 H32" />
    </>
  ),
  "alternating-current": (
    <>
      <circle cx="14" cy="24" r="9" />
      <path className={A} d="M14 24 L20.4 17.6" />
      <line x1="24" y1="24" x2="44" y2="24" />
      <polyline points={sine(24, 44, 24, 9, 1, Math.PI / 4)} />
    </>
  ),
  "electromagnetic-waves": (
    <>
      <line x1="4" y1="24" x2="44" y2="24" />
      <polyline className={A} points={sine(4, 44, 24, 12, 1.5)} />
      <polyline points={sine(4, 44, 24, 6, 1.5)} strokeDasharray="2 2" transform="skewX(-30) translate(14 0)" />
    </>
  ),
  "ray-optics-and-optical-instruments": (
    <>
      <line x1="2" y1="24" x2="46" y2="24" strokeDasharray="1.5 2.5" />
      <ellipse cx="22" cy="24" rx="3" ry="16" />
      <path className={A} d="M4 14 H22 L40 30 M4 34 H22 L40 18" />
    </>
  ),
  "wave-optics": (
    <>
      <path d="M8 6 V20 M8 23 V25 M8 28 V42" />
      <line x1="40" y1="6" x2="40" y2="42" />
      <path className={A} d="M40 24 C34 24 36 21 40 21 M40 24 C34 24 36 27 40 27 M40 18 C37 18 37 15 40 15 M40 30 C37 30 37 33 40 33" />
      <path d="M8 21.5 C20 16 28 16 40 21 M8 26.5 C20 32 28 32 40 27" strokeDasharray="1.5 2.5" />
    </>
  ),
  "dual-nature-of-radiation-and-matter": (
    <>
      <line x1="10" y1="40" x2="38" y2="40" strokeWidth="2.25" />
      <polyline className={A} points={Array.from({ length: 25 }, (_, i) => `${6 + i},${14 + i - 3 * Math.sin(i * 1.1)}`).join(" ")} />
      <circle cx="30" cy="34" r="1.8" className={AF} />
      <path d="M31.5 32.5 L40 22 M36.6 22.4 L40 22 L39.8 25.4" />
    </>
  ),
  atoms: (
    <>
      <circle cx="24" cy="24" r="2.5" className={AF} />
      <circle cx="24" cy="24" r="9" />
      <circle cx="24" cy="24" r="17" />
      <path className={A} d="M24 7 C30 9 32 12 32 15.5 M29.6 13.6 L32 15.5 L33.8 12.8" />
    </>
  ),
  nuclei: (
    <>
      {[
        [21, 21],
        [27, 21],
        [24, 26],
        [18, 26],
        [30, 26],
        [21, 31],
        [27, 31],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="3" fill="var(--bg)" />
      ))}
      <circle className={AF} cx="40" cy="10" r="2.5" />
      <path className={A} d="M31 18 L38 12" strokeDasharray="2 2" />
    </>
  ),
  "semiconductor-electronics": (
    <>
      <line x1="4" y1="24" x2="44" y2="24" />
      <path d="M17 14 V34 L31 24 Z" fill="var(--bg)" />
      <line className={A} x1="31" y1="14" x2="31" y2="34" strokeWidth="2.25" />
    </>
  ),
};

export function ChapterGlyph({ slug, size = 48, className = "" }: { slug: string; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden
      className={`chapter-glyph shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="square"
      strokeLinejoin="miter"
    >
      {GLYPHS[slug] ?? <rect x="8" y="8" width="32" height="32" />}
    </svg>
  );
}
