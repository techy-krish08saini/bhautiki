/**
 * Parse a student's numerical answer. Accepts "4.9", "4,9", "4.9e3",
 * "4.9 × 10^3", "4.9x10^-3" and ignores a trailing unit ("4.9 m/s").
 */
export function parseAnswer(raw: string): number | null {
  let s = raw.trim().replace(/,/g, ".").replace(/−/g, "-");
  s = s.replace(/\s*[x×*]\s*10\s*\^\s*\(?\s*([+-]?\d+)\s*\)?/i, "e$1");
  const m = s.match(/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i);
  if (!m) return null;
  const v = Number(m[0]);
  return Number.isFinite(v) ? v : null;
}

/**
 * CBSE answers are usually given to 2–3 significant figures, so a relative
 * tolerance (default 2 %) is fairer than exact matching.
 */
export function isClose(value: number, answer: number, relTol = 0.02, absTol = 1e-9) {
  return Math.abs(value - answer) <= Math.max(relTol * Math.abs(answer), absTol);
}
