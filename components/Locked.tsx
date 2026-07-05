"use client";

/**
 * Paywall wrapper: renders real content blurred + watermarked with a lock,
 * so the buyer sees the shape and depth of what unlocks without the numbers.
 */
export default function Locked({
  children,
  locked,
  className = "",
  compact = false,
}: {
  children: React.ReactNode;
  locked: boolean;
  className?: string;
  compact?: boolean;
}) {
  if (!locked) return <div className={className}>{children}</div>;
  return (
    <div className={`relative ${className}`} aria-label="Locked content — purchase to unlock">
      <div className="locked-blur watermark" aria-hidden>
        {children}
      </div>
      <div className="absolute inset-0 grid place-items-center">
        <div
          className={`flex items-center gap-2 rounded-full border border-ink-600 bg-ink-950/85 text-ink-200 backdrop-blur ${compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm"}`}
        >
          <LockIcon />
          <span>Included in full report</span>
        </div>
      </div>
    </div>
  );
}

export function LockIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect x="3" y="7" width="10" height="7" rx="1.5" fill="#e09526" />
      <path
        d="M5 7V5a3 3 0 0 1 6 0v2"
        stroke="#e09526"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
