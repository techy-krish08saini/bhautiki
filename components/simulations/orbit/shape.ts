import { useMemo } from "react";
import { SECTORS, fanArea, initialState, orbitElements, predictPath, type OrbitParams } from "./model";

/** Shared, per-params facts about the orbit: path, sectors and their areas. */
export function useOrbitShape(p: OrbitParams) {
  return useMemo(() => {
    const el = orbitElements(initialState(p));
    const path = predictPath(p, SECTORS * 50);
    const bound = el.kind === "circle" || el.kind === "ellipse";
    const per = 50;
    const sectors = bound
      ? Array.from({ length: SECTORS }, (_, k) => {
          const slice = path.slice(k * per * 2, (k + 1) * per * 2 + 2);
          return { pts: slice, area: fanArea(slice) }; // area in R_E²
        })
      : [];
    return { el, path, sectors };
  }, [p]);
}

