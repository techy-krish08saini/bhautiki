/**
 * Heating ice at a steady power (NCERT Class 11, Thermal Properties of Matter).
 * Heat in so far Q = P t, spent in order:
 *   warm the ice to 0 °C:   Q₁ = m c_ice (0 − T₀)
 *   melt it:                Q₂ = m L_f              (temperature stays at 0 °C)
 *   warm the water to 100:  Q₃ = m c_w × 100
 *   boil it away:           Q₄ = m L_v              (temperature stays at 100 °C)
 *   then warm the steam:    Q = m c_steam ΔT
 * Linear expansion: ΔL = α L ΔT.  Newton's law of cooling: T = Tₛ + (T₀ − Tₛ) e^(−kt).
 */
export const C_ICE = 2100; // J/kg K
export const C_WATER = 4186;
export const C_STEAM = 2010;
export const L_FUSION = 3.34e5; // J/kg
export const L_VAPOUR = 2.26e6;
export const ALPHA_STEEL = 1.2e-5; // /K

export type HeatParams = { m: number; P: number; T0: number }; // kg, W, °C

export type Phase = "ice" | "melting" | "water" | "boiling" | "steam";
export type HeatState = { T: number; ice: number; water: number; steam: number; phase: Phase; Q: number };

export function stages(p: HeatParams) {
  const q1 = p.m * C_ICE * (0 - p.T0);
  const q2 = p.m * L_FUSION;
  const q3 = p.m * C_WATER * 100;
  const q4 = p.m * L_VAPOUR;
  return { q1, q2, q3, q4, toMelt: q1, melted: q1 + q2, toBoil: q1 + q2 + q3, boiled: q1 + q2 + q3 + q4 };
}

/** State after absorbing heat Q (J). */
export function stateAfter(p: HeatParams, Q: number): HeatState {
  const s = stages(p);
  if (Q < s.toMelt) return { T: p.T0 + Q / (p.m * C_ICE), ice: p.m, water: 0, steam: 0, phase: "ice", Q };
  if (Q < s.melted) {
    const melted = (Q - s.toMelt) / L_FUSION;
    return { T: 0, ice: p.m - melted, water: melted, steam: 0, phase: "melting", Q };
  }
  if (Q < s.toBoil) return { T: (Q - s.melted) / (p.m * C_WATER), ice: 0, water: p.m, steam: 0, phase: "water", Q };
  if (Q < s.boiled) {
    const gone = (Q - s.toBoil) / L_VAPOUR;
    return { T: 100, ice: 0, water: p.m - gone, steam: gone, phase: "boiling", Q };
  }
  return { T: 100 + (Q - s.boiled) / (p.m * C_STEAM), ice: 0, water: 0, steam: p.m, phase: "steam", Q };
}

export const expansion = (L: number, dT: number, alpha = ALPHA_STEEL) => alpha * L * dT;

export const cooling = (Ts: number, T0: number, k: number, t: number) => Ts + (T0 - Ts) * Math.exp(-k * t);
