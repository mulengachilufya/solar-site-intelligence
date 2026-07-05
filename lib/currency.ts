export const REPORT_PRICE_USD = Number(
  process.env.NEXT_PUBLIC_REPORT_PRICE_USD ?? 49
);

/**
 * Indicative USD→ZMW rate for display. In production, replace with a daily
 * FX fetch; the checkout charges the payment-provider-confirmed amount.
 */
export const USD_TO_ZMW = 27.5;

export function priceZmw(usd: number = REPORT_PRICE_USD): number {
  return Math.round(usd * USD_TO_ZMW);
}

export function fmtUsd(v: number): string {
  return v.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

export function fmtZmw(v: number): string {
  return `K${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function fmtCompactUsd(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `$${Math.round(v / 1000)}k`;
  return `$${Math.round(v)}`;
}
