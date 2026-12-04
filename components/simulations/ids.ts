/** Simulation ids a chapter can name in its JSON "sim" field. Keep in sync with registry.tsx. */
export const SIM_IDS = ["spring", "projectile", "orbit", "efield", "optics", "kinematics", "banking", "string", "induction", "measure", "track", "rotation", "wire", "fluids", "heating", "piston", "gas", "capacitor", "circuit", "lorentz", "magnet", "lcr", "emwave", "young", "photo", "bohr", "nucleus", "diode"] as const;
export type SimId = (typeof SIM_IDS)[number];
