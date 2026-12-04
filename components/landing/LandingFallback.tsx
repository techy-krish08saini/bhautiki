/**
 * Static 2D plates for the landing sequence: used when WebGL is unavailable.
 * One diagram per stage, drawn from the same physics (shapes, not animation).
 */
export function LandingFallback({ stage }: { stage: number }) {
  const s = "var(--paper)";
  const m = "var(--plate-muted)";
  return (
    <svg viewBox="-300 -220 600 440" className="h-full w-full" aria-hidden>
      <defs>
        <marker id="lf-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L8 4L0 8z" fill={s} />
        </marker>
      </defs>
      {stage <= 1 && (
        <g>
          <line x1="-40" y1="-160" x2="40" y2="-160" stroke={s} />
          {/* θ₀ = 12° and 38°, L = 250 px */}
          <line x1="0" y1="-160" x2={250 * Math.sin(0.21)} y2={-160 + 250 * Math.cos(0.21)} stroke={m} strokeDasharray="3 3" />
          <line x1="0" y1="-160" x2={250 * Math.sin(stage ? 0.66 : 0.21)} y2={-160 + 250 * Math.cos(stage ? 0.66 : 0.21)} stroke={s} />
          <circle cx={250 * Math.sin(stage ? 0.66 : 0.21)} cy={-160 + 250 * Math.cos(stage ? 0.66 : 0.21)} r="10" fill={s} />
          <line x1="0" y1="-160" x2="0" y2="100" stroke={m} strokeDasharray="2 4" />
        </g>
      )}
      {stage === 2 && (
        <g>
          {/* Star at the focus (0,0). a = 133, e = 0.5: b = 115, centre 67 below the focus. */}
          <ellipse cx="0" cy="67" rx="115" ry="133" fill="none" stroke={m} />
          <circle cx="0" cy="0" r="12" fill={s} />
          {/* Two sectors of equal area: long and thin near aphelion, short and wide near perihelion */}
          <path d="M0 0 L-20 199 L20 199 Z" fill={s} opacity="0.18" />
          <path d="M0 0 L-80 -46 L80 -46 Z" fill={s} opacity="0.18" />
          <circle cx="0" cy="200" r="8" fill={s} />
        </g>
      )}
      {stage === 3 && (
        <g>
          {Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2;
            return <line key={i} x1={20 * Math.cos(a)} y1={20 * Math.sin(a)} x2={180 * Math.cos(a)} y2={180 * Math.sin(a)} stroke={s} strokeOpacity="0.6" markerEnd="url(#lf-a)" />;
          })}
          <circle r="12" fill="var(--vermilion)" />
        </g>
      )}
      {stage >= 4 && (
        <g>
          <line x1="-260" y1="0" x2="260" y2="0" stroke={s} />
          {stage === 4 && (
            <polyline
              fill="none"
              stroke="var(--vermilion)"
              strokeWidth="2"
              points={Array.from({ length: 101 }, (_, i) => {
                const x = -240 + i * 4.8;
                return `${x},${-60 * Math.sin((2 * Math.PI * (x + 240)) / 160)}`;
              }).join(" ")}
            />
          )}
        </g>
      )}
    </svg>
  );
}
