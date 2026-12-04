/**
 * An ideal gas in a cylinder (NCERT Class 11, Thermodynamics). Diatomic (air):
 *   Cv = 5R/2, Cp = 7R/2, γ = 1.4.  Start: P₁ = 100 kPa, V₁ = 1.2 L, T₁ = 300 K.
 *
 *   First law:   ΔQ = ΔU + ΔW      (ΔW = work done BY the gas, ΔU = n Cv ΔT)
 *   isothermal:  PV = const,        W = nRT ln(V₂/V₁),               ΔU = 0
 *   adiabatic:   PV^γ = const,      W = (P₁V₁ − P₂V₂)/(γ − 1),        Q = 0
 *   isobaric:    P = const,         W = P (V₂ − V₁),                  Q = n Cp ΔT
 *   isochoric:   V = const,         W = 0,                            Q = n Cv ΔT
 *   cycle (two isobars, two isochores): net W = (P_high − P_low)(V_big − V_small), the enclosed area.
 */
export const R = 8.314;
export const GAMMA = 1.4;
export const CV = 2.5 * R;
export const CP = 3.5 * R;
export const P1 = 1e5; // Pa
export const V1 = 1.2e-3; // m³
export const T1 = 300; // K
export const N = (P1 * V1) / (R * T1); // mol

export type Process = "isothermal" | "adiabatic" | "isobaric" | "isochoric" | "cycle";
export type PistonParams = { process: Process; ratio: number }; // V₂/V₁ (isochoric: T₂/T₁)
export type GasPoint = { P: number; V: number; T: number; W: number; Q: number; dU: number };

const point = (P: number, V: number, W: number): GasPoint => {
  const T = (P * V) / (N * R);
  const dU = N * CV * (T - T1);
  return { P, V, T, W, Q: dU + W, dU };
};

/** State a fraction s ∈ [0, 1] of the way along the process, with W, Q, ΔU so far. */
export function along(p: PistonParams, s: number): GasPoint {
  const k = p.ratio;
  switch (p.process) {
    case "isothermal": {
      const V = V1 * (1 + (k - 1) * s);
      return point((N * R * T1) / V, V, N * R * T1 * Math.log(V / V1));
    }
    case "adiabatic": {
      const V = V1 * (1 + (k - 1) * s);
      const P = P1 * (V1 / V) ** GAMMA;
      return point(P, V, (P1 * V1 - P * V) / (GAMMA - 1));
    }
    case "isobaric": {
      const V = V1 * (1 + (k - 1) * s);
      return point(P1, V, P1 * (V - V1));
    }
    case "isochoric": {
      const T = T1 * (1 + (k - 1) * s);
      return point((N * R * T) / V1, V1, 0);
    }
    case "cycle": {
      // A → B isobaric expansion at P₁, B → C isochoric cooling, C → D isobaric compression, D → A isochoric heating.
      const V2 = V1 * k, P2 = P1 * 0.5;
      const q = s * 4;
      const leg = Math.min(3, Math.floor(q));
      const u = q - leg;
      const wAB = P1 * (V2 - V1);
      if (leg === 0) return point(P1, V1 + (V2 - V1) * u, P1 * (V2 - V1) * u);
      if (leg === 1) return point(P1 + (P2 - P1) * u, V2, wAB);
      if (leg === 2) return point(P2, V2 + (V1 - V2) * u, wAB - P2 * (V2 - V1) * u);
      return point(P2 + (P1 - P2) * u, V1, wAB - P2 * (V2 - V1));
    }
  }
}

/** Heat taken in over a cycle (on the legs where heat flows in), for efficiency. */
export function cycleHeatIn(ratio: number) {
  const V2 = V1 * ratio, P2 = P1 * 0.5;
  const TA = T1, TB = (P1 * V2) / (N * R), TD = (P2 * V1) / (N * R);
  return N * CP * (TB - TA) + N * CV * (TA - TD); // A→B (isobaric, heated) and D→A (isochoric, heated)
}
