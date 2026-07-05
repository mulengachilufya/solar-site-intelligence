"use client";

/** Circular suitability-score gauge (SVG, no dependencies). */
export default function ScoreGauge({
  score,
  size = 148,
  label = "Suitability",
}: {
  score: number;
  size?: number;
  label?: string;
}) {
  const r = size / 2 - 10;
  const c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(100, score)) / 100;
  const color = score >= 70 ? "#3da06b" : score >= 45 ? "#d9a13b" : "#cf5a4e";

  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#243447"
          strokeWidth="9"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${c * frac} ${c}`}
          style={{ transition: "stroke-dasharray 0.9s cubic-bezier(.22,1,.36,1)" }}
        />
      </svg>
      <div className="absolute text-center">
        <div className="font-tabular text-4xl font-semibold" style={{ color }}>
          {Math.round(score)}
        </div>
        <div className="mt-0.5 text-[10px] uppercase tracking-[0.2em] text-ink-400">
          {label}
        </div>
      </div>
    </div>
  );
}
