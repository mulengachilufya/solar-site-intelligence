"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ScoreGauge from "./ScoreGauge";
import Locked, { LockIcon } from "./Locked";
import Consultant from "./Consultant";
import {
  BreakdownBars,
  ElevationProfile,
  MonthlyBars,
  MonthlyLine,
  MARK,
} from "./charts";
import { fmtCompactUsd, fmtUsd, fmtZmw, priceZmw, REPORT_PRICE_USD } from "@/lib/currency";
import { getReport, isPurchased } from "@/lib/store";
import type { DataSource, Report } from "@/lib/types";

export default function ReportClient({ reportId }: { reportId: string }) {
  const [report, setReport] = useState<Report | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const params = useSearchParams();

  useEffect(() => {
    const r = getReport(reportId);
    const purchased = isPurchased(reportId);
    setReport(r);
    setUnlocked(purchased);
    setLoaded(true);
    // /report/[id]?print=1 → open the PDF (print) dialog once rendered.
    if (r && purchased && params.get("print") === "1") {
      const t = setTimeout(() => window.print(), 900);
      return () => clearTimeout(t);
    }
  }, [reportId, params]);

  if (!loaded) {
    return <div className="p-16 text-center text-ink-400">Loading report…</div>;
  }

  if (!report) {
    return (
      <div className="mx-auto max-w-lg px-5 py-24 text-center">
        <h1 className="font-display text-2xl text-ink-100">Report not found</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-400">
          This report isn&apos;t on this device. Reports live in your browser (and in
          your account when signed in) — run the analysis again from the Map Studio,
          or sign in on the Account page to sync purchased reports.
        </p>
        <Link
          href="/studio"
          className="mt-6 inline-block rounded-md bg-solar-500 px-5 py-2.5 text-sm font-semibold text-ink-950"
        >
          Open Map Studio
        </Link>
      </div>
    );
  }

  const r = report;
  const locked = !unlocked;

  return (
    <div className="mx-auto max-w-5xl px-5 pb-24 pt-8">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="no-print mb-6 flex items-center justify-between text-xs text-ink-400">
        <Link href="/studio" className="hover:text-ink-200">← Back to Map Studio</Link>
        {unlocked ? (
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-good/40 bg-good/10 px-2.5 py-1 text-good">
              Purchased · full access
            </span>
            <button
              onClick={() => window.print()}
              className="rounded-md border border-ink-600 px-3 py-1.5 text-ink-200 hover:border-ink-400"
            >
              Download PDF
            </button>
          </div>
        ) : (
          <span className="rounded-full border border-solar-500/40 bg-solar-500/10 px-2.5 py-1 text-solar-300">
            Free preview — most sections locked
          </span>
        )}
      </div>

      {/* ── Executive summary ──────────────────────────────────────────── */}
      <section className="print-light print-block rounded-xl border border-ink-800 bg-ink-900 p-6 md:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          <div className="shrink-0 text-center">
            <ScoreGauge score={r.score} size={150} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.25em] text-ink-400">
              Solar site feasibility report · {new Date(r.createdAt).toLocaleDateString()}
            </p>
            <h1 className="mt-1 font-display text-2xl text-ink-50 md:text-3xl">
              {r.site.placeName || `${r.site.point.lat.toFixed(4)}, ${r.site.point.lng.toFixed(4)}`}
            </h1>
            <p className="mt-0.5 font-mono text-xs text-ink-400">
              {r.site.point.lat.toFixed(5)}, {r.site.point.lng.toFixed(5)} · {r.site.areaHa.toFixed(0)} ha ·{" "}
              {r.site.targetMw} MW {r.site.technology === "tracker" ? "single-axis tracker" : "fixed tilt"}
              {!r.site.inAfrica && " · outside Africa (fully analyzed)"}
            </p>
            <p
              className={`mt-3 inline-block rounded-md px-3 py-1 text-sm font-semibold ${
                r.verdict === "Highly Recommended"
                  ? "bg-good/15 text-good"
                  : r.verdict === "Recommended with Conditions"
                    ? "bg-warn/15 text-warn"
                    : "bg-bad/15 text-bad"
              }`}
            >
              {r.verdict}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-ink-200">{r.summaryProse}</p>
          </div>
        </div>

        {/* Fatal flaw panel — always visible, even in the teaser */}
        <div
          className={`mt-6 rounded-lg border p-4 ${
            r.fatalFlaws.length > 0
              ? "border-bad/50 bg-bad/10"
              : "border-good/40 bg-good/10"
          }`}
        >
          <p className={`flex items-center gap-2 text-sm font-semibold ${r.fatalFlaws.length > 0 ? "text-bad" : "text-good"}`}>
            {r.fatalFlaws.length > 0 ? (
              <>⚠ Fatal Issue{r.fatalFlaws.length > 1 ? "s" : ""} Detected ({r.fatalFlaws.length})</>
            ) : (
              <>✓ No fatal flaws detected</>
            )}
          </p>
          {r.fatalFlaws.length > 0 && (
            <Locked locked={locked} compact className="mt-3">
              <ul className="space-y-3">
                {r.fatalFlaws.map((f) => (
                  <li key={f.code} className="rounded-md border border-bad/30 bg-ink-950/40 p-3">
                    <p className="text-sm font-medium text-bad">{f.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-300">{f.detail}</p>
                  </li>
                ))}
              </ul>
            </Locked>
          )}
          {r.fatalFlaws.length === 0 && (
            <p className="mt-1 text-xs text-ink-300">
              Checked: protected-area intersection, resource floor, slope vs. your {r.site.maxSlopePct}% limit,
              buildable area, and 60 km grid-distance ceiling.
            </p>
          )}
        </div>

        {/* Score breakdown */}
        <div className="mt-6">
          <SectionLabel source={undefined}>Score composition</SectionLabel>
          <Locked locked={locked}>
            <BreakdownBars data={r.breakdown} />
          </Locked>
        </div>
      </section>

      {/* ── Paywall banner (teaser only) ────────────────────────────────── */}
      {locked && (
        <div className="no-print sticky top-20 z-30 mt-6 rounded-xl border border-solar-500/50 bg-ink-900/95 p-5 shadow-2xl backdrop-blur">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
            <div>
              <p className="flex items-center gap-2 font-medium text-ink-100">
                <LockIcon size={15} /> Unlock the full report — {fmtUsd(REPORT_PRICE_USD)}
                <span className="text-xs font-normal text-ink-400">≈ {fmtZmw(priceZmw())} · one-off, no subscription</span>
              </p>
              <p className="mt-1 text-xs text-ink-300">
                Full 8-section technical detail · fatal-flaw triggers · financial snapshot · PDF download ·
                AI Site Consultant · saved to your account permanently
              </p>
            </div>
            <Link
              href={`/checkout/${r.id}`}
              className="shrink-0 rounded-md bg-solar-500 px-6 py-2.5 text-sm font-semibold text-ink-950 hover:bg-solar-400"
            >
              Unlock now
            </Link>
          </div>
        </div>
      )}

      {/* ── 1. Solar Resource ───────────────────────────────────────────── */}
      <ReportSection n={1} title="Solar Resource" source={r.solar.source}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metric label="GHI (annual)" value={`${r.solar.ghiAnnual}`} unit="kWh/m²/day" />
          <Metric label="DNI (annual)" value={`${r.solar.dniAnnual}`} unit="kWh/m²/day" locked={locked} />
          <Metric label="Peak sun hours" value={`${r.solar.peakSunHours}`} unit="h/day" locked={locked} />
          <Metric label="Seasonal variation" value={`${r.solar.seasonalVariationPct}`} unit="%" locked={locked} />
        </div>
        <Locked locked={locked} className="mt-5">
          <SectionLabel>Monthly GHI profile (kWh/m²/day)</SectionLabel>
          <MonthlyBars data={r.solar.ghiMonthly} color={MARK.solar} unit="kWh/m²/day" />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Metric label="Specific yield" value={`${r.solar.specificYield}`} unit="kWh/kWp/yr" />
            <Metric
              label={`Annual yield @ ${r.site.targetMw} MW`}
              value={`${r.solar.annualYieldGwhLow}–${r.solar.annualYieldGwhHigh}`}
              unit="GWh/yr"
            />
          </div>
        </Locked>
      </ReportSection>

      {/* ── 2. Terrain & Engineering ────────────────────────────────────── */}
      <ReportSection n={2} title="Terrain & Engineering" source={r.terrain.source}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metric label="Avg slope" value={`${r.terrain.slopeAvgPct}`} unit="%" />
          <Metric label="Max slope" value={`${r.terrain.slopeMaxPct}`} unit="%" locked={locked} />
          <Metric label="Elevation" value={`${r.terrain.elevationMean}`} unit="m ASL" locked={locked} />
          <Metric label="Aspect" value={r.terrain.aspect} unit="" locked={locked} small />
        </div>
        <Locked locked={locked} className="mt-5">
          <SectionLabel>Elevation cross-section (west → east)</SectionLabel>
          <ElevationProfile data={r.terrain.profile} />
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            <Metric
              label={`Buildable at ≤${r.site.maxSlopePct}% slope`}
              value={`${r.terrain.buildableAreaPct}`}
              unit={`% · ~${r.terrain.buildableAreaHa} ha`}
            />
            <Metric label="Cut & fill outlook" value={r.terrain.cutFillFlag} unit="" small />
            <Metric
              label="Elevation range"
              value={`${r.terrain.elevationMin}–${r.terrain.elevationMax}`}
              unit="m"
            />
          </div>
        </Locked>
      </ReportSection>

      {/* ── 3. Grid & Infrastructure ────────────────────────────────────── */}
      <ReportSection n={3} title="Grid & Infrastructure" source={r.grid.source}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metric
            label="Nearest transmission line"
            value={
              r.grid.nearestLineKm != null
                ? `${r.grid.nearestLineKm}`
                : r.grid.source === "live"
                  ? "none mapped"
                  : "—"
            }
            unit={r.grid.nearestLineKm != null ? `km${r.grid.nearestLineVoltage ? ` · ${r.grid.nearestLineVoltage}` : ""}` : ""}
          />
          <Metric
            label="Nearest substation"
            value={
              r.grid.nearestSubstationKm != null
                ? `${r.grid.nearestSubstationKm}`
                : r.grid.source === "live"
                  ? "none mapped"
                  : "—"
            }
            unit={r.grid.nearestSubstationKm != null ? "km" : ""}
            locked={locked}
          />
          <Metric
            label="Nearest access road"
            value={
              r.grid.nearestRoadKm != null
                ? `${r.grid.nearestRoadKm}`
                : r.grid.source === "live"
                  ? "none mapped"
                  : "—"
            }
            unit={r.grid.nearestRoadKm != null ? `km · ${r.grid.nearestRoadType}` : ""}
            locked={locked}
          />
          <Metric
            label="Interconnection rating"
            value={r.grid.interconnectionRating}
            unit=""
            small
            tone={
              r.grid.interconnectionRating === "near"
                ? "good"
                : r.grid.interconnectionRating === "moderate"
                  ? "warn"
                  : "bad"
            }
          />
        </div>
        <Locked locked={locked} className="mt-4">
          <p className="rounded-md border border-ink-700 bg-ink-850 p-3 text-xs leading-relaxed text-ink-300">
            {r.grid.interconnectionRating === "near" &&
              "Transmission is close enough that interconnection cost should be a manageable share of CAPEX. Open a formal grid-connection enquiry with the utility early — queue position matters more than distance."}
            {r.grid.interconnectionRating === "moderate" &&
              "Interconnection is feasible but the tie-line will be a real line item. Budget survey and wayleave time; verify the nearest line's voltage and available capacity with the utility before land commitment."}
            {(r.grid.interconnectionRating === "far" || r.grid.interconnectionRating === "unknown") &&
              "Mapped transmission is distant or absent in OpenStreetMap data. This is the site's defining risk: confirm against the utility's network map before spending further — OSM coverage of rural African grid assets is incomplete."}
            {r.grid.nearestSubstationName && ` Nearest mapped substation: ${r.grid.nearestSubstationName}.`}
          </p>
        </Locked>
      </ReportSection>

      {/* ── 4. Environmental & Ecological ───────────────────────────────── */}
      <ReportSection n={4} title="Environmental & Ecological" source={r.environment.source}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Metric
            label="Protected-area intersection"
            value={
              r.environment.intersectsProtected
                ? "YES — inside"
                : r.environment.source === "live"
                  ? "clear"
                  : "not checked"
            }
            unit=""
            small
            tone={
              r.environment.intersectsProtected
                ? "bad"
                : r.environment.source === "live"
                  ? "good"
                  : "warn"
            }
          />
          <Metric
            label="Nearest protected area"
            value={
              r.environment.nearestProtected
                ? `${r.environment.nearestProtected.distanceKm}`
                : r.environment.source === "live"
                  ? "none within 20 km"
                  : "—"
            }
            unit={r.environment.nearestProtected ? `km · ${r.environment.nearestProtected.name}` : ""}
            locked={locked}
            small
          />
          <Metric
            label="Ecological sensitivity"
            value={r.environment.sensitivity}
            unit=""
            small
            locked={locked}
            tone={
              r.environment.sensitivity === "low"
                ? "good"
                : r.environment.sensitivity === "moderate"
                  ? "warn"
                  : "bad"
            }
          />
        </div>
        <Locked locked={locked} className="mt-4">
          <p className="rounded-md border border-ink-700 bg-ink-850 p-3 text-xs leading-relaxed text-ink-300">
            {r.environment.notes}
          </p>
        </Locked>
      </ReportSection>

      {/* ── 5. Water & Hydrology ────────────────────────────────────────── */}
      <ReportSection n={5} title="Water & Hydrology" source={r.water.source}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Metric
            label="Nearest water feature"
            value={
              r.water.nearestWaterKm != null
                ? `${r.water.nearestWaterKm}`
                : r.water.source === "live"
                  ? "none mapped"
                  : "—"
            }
            unit={
              r.water.nearestWaterKm != null
                ? `km · ${r.water.nearestWaterName ?? r.water.nearestWaterType ?? ""}`
                : ""
            }
          />
          <Metric
            label="Flood-risk proxy"
            value={r.water.floodProxy}
            unit=""
            small
            locked={locked}
            tone={r.water.floodProxy === "low" ? "good" : r.water.floodProxy === "moderate" ? "warn" : "bad"}
          />
          <Metric
            label="Feature type"
            value={r.water.nearestWaterType ?? "—"}
            unit=""
            small
            locked={locked}
          />
        </div>
        <Locked locked={locked} className="mt-4">
          <p className="rounded-md border border-ink-700 bg-ink-850 p-3 text-xs leading-relaxed text-ink-300">
            {r.water.floodNote}
          </p>
        </Locked>
      </ReportSection>

      {/* ── 6. Land & Access ────────────────────────────────────────────── */}
      <ReportSection n={6} title="Land & Access" source={r.land.source}>
        <div className="grid grid-cols-2 gap-3">
          <Metric
            label="Nearest settlement"
            value={
              r.land.nearestSettlement
                ? `${r.land.nearestSettlement.distanceKm}`
                : "none within 30 km"
            }
            unit={
              r.land.nearestSettlement
                ? `km · ${r.land.nearestSettlement.name} (${r.land.nearestSettlement.type})`
                : ""
            }
          />
          <Metric
            label="Road accessibility"
            value={r.land.roadAccess}
            unit=""
            small
            locked={locked}
            tone={r.land.roadAccess === "good" ? "good" : r.land.roadAccess === "moderate" ? "warn" : "bad"}
          />
        </div>
        <Locked locked={locked} className="mt-4">
          <p className="rounded-md border border-ink-700 bg-ink-850 p-3 text-xs leading-relaxed text-ink-300">
            {r.land.landHint}
          </p>
        </Locked>
      </ReportSection>

      {/* ── 7. Climate ──────────────────────────────────────────────────── */}
      <ReportSection n={7} title="Climate" source={r.climate.source}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Metric label="Mean temp" value={`${r.climate.tempMeanC}`} unit="°C" />
          <Metric label="Max (monthly avg)" value={`${r.climate.tempMaxC}`} unit="°C" locked={locked} />
          <Metric label="Min (monthly avg)" value={`${r.climate.tempMinC}`} unit="°C" locked={locked} />
          <Metric label="Annual rainfall" value={`${r.climate.rainfallAnnualMm}`} unit="mm" locked={locked} />
        </div>
        <Locked locked={locked} className="mt-5">
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <SectionLabel>Monthly rainfall (mm)</SectionLabel>
              <MonthlyBars data={r.climate.rainfallMonthly} color={MARK.water} unit="mm" height={150} />
            </div>
            <div>
              <SectionLabel>Monthly mean temperature (°C)</SectionLabel>
              <MonthlyLine data={r.climate.tempMonthly} color={MARK.bad} unit="°C" height={150} />
            </div>
          </div>
          {r.climate.riskFlags.length > 0 && (
            <ul className="mt-4 space-y-1.5">
              {r.climate.riskFlags.map((f, i) => (
                <li key={i} className="rounded-md border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">
                  ⚠ {f}
                </li>
              ))}
            </ul>
          )}
        </Locked>
      </ReportSection>

      {/* ── 8. Financial Snapshot ───────────────────────────────────────── */}
      <ReportSection n={8} title="Financial Snapshot" source="estimated">
        <div className="mb-4 rounded-md border border-warn/40 bg-warn/10 p-3 text-xs leading-relaxed text-warn">
          <strong>Directional only.</strong> These figures come from stated public benchmark
          assumptions, not a site-specific engineering or financial model. They exist to tell you
          whether this site is worth real diligence — they are not a substitute for a bankable
          feasibility study, licensed engineering, or environmental due diligence.
        </div>
        <Locked locked={locked}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Metric
              label="Indicative CAPEX / MW"
              value={`${fmtCompactUsd(r.financial.capexPerMwLowUsd)}–${fmtCompactUsd(r.financial.capexPerMwHighUsd)}`}
              unit="USD"
              small
            />
            <Metric
              label={`Total CAPEX @ ${r.site.targetMw} MW`}
              value={`${fmtCompactUsd(r.financial.capexTotalLowUsd)}–${fmtCompactUsd(r.financial.capexTotalHighUsd)}`}
              unit="USD"
              small
            />
            <Metric label="Est. capacity factor" value={`${r.financial.capacityFactorPct}`} unit="%" />
            <Metric
              label="Indicative LCOE"
              value={`${r.financial.lcoeLowUsdMwh}–${r.financial.lcoeHighUsdMwh}`}
              unit="USD/MWh"
            />
          </div>
          <details className="mt-4 rounded-md border border-ink-700 bg-ink-850 p-3 text-xs text-ink-300">
            <summary className="cursor-pointer font-medium text-ink-200">
              Assumptions (read before quoting these numbers)
            </summary>
            <ul className="mt-2 space-y-1 leading-relaxed">
              {r.financial.assumptions.map((a, i) => (
                <li key={i}>• {a}</li>
              ))}
            </ul>
          </details>
        </Locked>
      </ReportSection>

      {/* ── AI Consultant (purchased only) ──────────────────────────────── */}
      {unlocked ? (
        <div className="no-print mt-10">
          <Consultant report={r} />
        </div>
      ) : (
        <div className="no-print mt-10 rounded-xl border border-ink-800 bg-ink-900 p-6 text-center">
          <p className="flex items-center justify-center gap-2 text-sm font-medium text-ink-200">
            <LockIcon size={15} /> AI Site Consultant
          </p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-ink-400">
            Ask questions grounded in this exact report — &ldquo;why did grid distance hurt the
            score?&rdquo;, &ldquo;what should I verify first?&rdquo; — included with the full report.
          </p>
        </div>
      )}

      <p className="mt-10 text-center text-[11px] leading-relaxed text-ink-500">
        Report {r.id} · Data: NASA POWER, OpenStreetMap contributors, Copernicus DEM (via Open-Meteo),
        {r.environment.source === "live" ? " Protected Planet / OSM protected areas," : ""} generated{" "}
        {new Date(r.createdAt).toLocaleString()}. Screening tool — verify all constraints with
        national authorities before committing capital.
      </p>
    </div>
  );
}

// ── Section + metric building blocks ─────────────────────────────────────────

function ReportSection({
  n,
  title,
  source,
  children,
}: {
  n: number;
  title: string;
  source: DataSource;
  children: React.ReactNode;
}) {
  return (
    <section className="print-light print-block mt-6 rounded-xl border border-ink-800 bg-ink-900 p-6 md:p-8">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-display text-lg text-ink-50">
          <span className="mr-2 text-ink-500">{n}.</span>
          {title}
        </h2>
        <SourceBadge source={source} />
      </div>
      {children}
    </section>
  );
}

export function SourceBadge({ source }: { source: DataSource }) {
  return source === "live" ? (
    <span className="rounded-full border border-good/40 bg-good/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-good">
      Live data
    </span>
  ) : (
    <span
      className="rounded-full border border-warn/40 bg-warn/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-warn"
      title="Benchmark estimate — live pipeline unavailable or not applicable"
    >
      Estimated
    </span>
  );
}

function SectionLabel({
  children,
}: {
  children: React.ReactNode;
  source?: DataSource;
}) {
  return (
    <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-ink-400">
      {children}
    </p>
  );
}

function Metric({
  label,
  value,
  unit,
  locked = false,
  small = false,
  tone,
}: {
  label: string;
  value: string;
  unit: string;
  locked?: boolean;
  small?: boolean;
  tone?: "good" | "warn" | "bad";
}) {
  const toneClass =
    tone === "good" ? "text-good" : tone === "warn" ? "text-warn" : tone === "bad" ? "text-bad" : "text-ink-50";
  const inner = (
    <div className="rounded-md border border-ink-700 bg-ink-850 p-3">
      <p className="truncate text-[10px] uppercase tracking-wider text-ink-400" title={label}>
        {label}
      </p>
      <p className={`mt-1 font-mono ${small ? "text-sm" : "text-xl"} capitalize ${toneClass}`}>
        {value}
      </p>
      {unit && <p className="truncate text-[10px] text-ink-400" title={unit}>{unit}</p>}
    </div>
  );
  return <Locked locked={locked} compact>{inner}</Locked>;
}
