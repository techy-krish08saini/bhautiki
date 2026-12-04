/**
 * Light: colours, bands and photon energies.
 *
 * The site keeps to four colours, with one exception: light itself is drawn
 * in its real colour, because the colour is the physics (a red Balmer line,
 * green fringes). Outside 380–750 nm it is shown in a neutral grey.
 */

export const C_LIGHT = 2.998e8; // m/s
export const H = 6.626e-34; // J s
export const EV = 1.602e-19; // J
/** hc in eV·nm: photon energy (eV) = HC_EV_NM / λ (nm) */
export const HC_EV_NM = 1239.84;

/** Approximate sRGB colour of monochromatic light (after Bruton). */
export function wavelengthColor(nm: number): string {
  if (nm < 380 || nm > 750) return "#8a8a90";
  let r = 0, g = 0, b = 0;
  if (nm < 440) [r, g, b] = [-(nm - 440) / 60, 0, 1];
  else if (nm < 490) [r, g, b] = [0, (nm - 440) / 50, 1];
  else if (nm < 510) [r, g, b] = [0, 1, -(nm - 510) / 20];
  else if (nm < 580) [r, g, b] = [(nm - 510) / 70, 1, 0];
  else if (nm < 645) [r, g, b] = [1, -(nm - 645) / 65, 0];
  else [r, g, b] = [1, 0, 0];
  // Dim towards the edges of vision
  const f = nm < 420 ? 0.35 + (0.65 * (nm - 380)) / 40 : nm > 700 ? 0.35 + (0.65 * (750 - nm)) / 50 : 1;
  const c = (x: number) => Math.round(255 * Math.pow(x * f, 0.8)).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

export type Band = { name: string; from: number; to: number };
/** The electromagnetic spectrum by wavelength (m), shortest first. */
export const BANDS: Band[] = [
  { name: "gamma rays", from: 0, to: 1e-11 },
  { name: "X-rays", from: 1e-11, to: 1e-8 },
  { name: "ultraviolet", from: 1e-8, to: 3.8e-7 },
  { name: "visible light", from: 3.8e-7, to: 7.5e-7 },
  { name: "infrared", from: 7.5e-7, to: 1e-3 },
  { name: "microwaves", from: 1e-3, to: 0.1 },
  { name: "radio waves", from: 0.1, to: Infinity },
];

export const bandOf = (lambda: number) => BANDS.find((b) => lambda >= b.from && lambda < b.to)?.name ?? "radio waves";

/** Format a length in metres with a sensible unit. */
export function formatLength(m: number) {
  const units: [number, string][] = [[1e3, "km"], [1, "m"], [1e-2, "cm"], [1e-3, "mm"], [1e-6, "µm"], [1e-9, "nm"], [1e-12, "pm"], [1e-15, "fm"]];
  for (const [s, u] of units) if (m >= s) return `${(m / s).toPrecision(3)} ${u}`;
  return `${(m / 1e-15).toPrecision(3)} fm`;
}
