/**
 * Semiconductor electronics.
 *
 * Band gaps: metals have overlapping bands; silicon E_g ≈ 1.1 eV; insulators ≳ 5 eV.
 * Intrinsic carriers: n_i ∝ T^{3/2} exp(−E_g / 2kT)   (silicon: 1.5 × 10¹⁶ m⁻³ at 300 K)
 * p–n junction (Shockley): I = I_s (e^{V/V_T} − 1),  V_T = kT/e ≈ 25.9 mV at 300 K
 *   forward: current rises steeply past ≈ 0.7 V (silicon); reverse: −I_s, tiny
 * Depletion width (abrupt junction): W = W₀ √((V_bi − V)/V_bi), built-in V_bi ≈ 0.7 V
 * Rectifiers (each conducting diode drops ≈ 0.7 V):
 *   half-wave  v_out = max(0, v_in − 0.7)
 *   full-wave bridge  v_out = max(0, |v_in| − 1.4)   (two diodes conduct at a time)
 */

export const K_B = 8.617e-5; // eV/K
export const IS = 1e-14; // A
export const VBI = 0.7; // V
export const W0 = 1; // µm, at zero bias

export const GAPS = { metal: 0, semiconductor: 1.1, insulator: 5.5 } as const;

/** Prefactor fixed so that silicon (E_g = 1.1 eV) has 1.5 × 10¹⁶ m⁻³ at 300 K. */
const NI_C = 1.5e16 / (300 ** 1.5 * Math.exp(-1.1 / (2 * K_B * 300)));
/** Intrinsic carrier density, m⁻³: n_i = C T^{3/2} e^{−E_g/2kT}. */
export const intrinsic = (T: number, Eg = 1.1) => NI_C * T ** 1.5 * Math.exp(-Eg / (2 * K_B * T));

export const thermalVoltage = (T = 300) => K_B * T;

/** Diode current, A. */
export const diodeCurrent = (V: number, T = 300) => IS * (Math.exp(V / thermalVoltage(T)) - 1);

/** Depletion width, µm (kept finite as V approaches V_bi). */
export const depletionWidth = (V: number) => W0 * Math.sqrt(Math.max(0.02, (VBI - V) / VBI));

export type Rectifier = "half" | "full";
export const rectify = (kind: Rectifier, vin: number) => (kind === "half" ? Math.max(0, vin - 0.7) : Math.max(0, Math.abs(vin) - 1.4));
