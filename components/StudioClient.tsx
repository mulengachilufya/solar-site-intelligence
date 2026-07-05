"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { LayerVisibility, OverlayData } from "./MapView";
import ScoreGauge from "./ScoreGauge";
import Locked, { LockIcon } from "./Locked";
import { polygonAreaHa, polygonCentroid } from "@/lib/geo";
import { fmtUsd, fmtZmw, priceZmw, REPORT_PRICE_USD } from "@/lib/currency";
import { saveReport, saveDraft, isPurchased } from "@/lib/store";
import type { LatLng, Report, Technology } from "@/lib/types";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-ink-950 text-ink-400">
      <div className="animate-pulse-soft text-sm">Loading satellite imagery…</div>
    </div>
  ),
});

interface GeocodeResult {
  name: string;
  lat: number;
  lng: number;
  type: string;
}

export default function StudioClient() {
  const router = useRouter();
  const search = useSearchParams();

  // Selection
  const [mode, setMode] = useState<"pin" | "draw">("pin");
  const [point, setPoint] = useState<LatLng | null>(null);
  const [polygon, setPolygon] = useState<LatLng[]>([]);
  const [placeName, setPlaceName] = useState<string>("");

  // Parameters
  const [targetMw, setTargetMw] = useState(50);
  const [technology, setTechnology] = useState<Technology>("fixed");
  const [maxSlopePct, setMaxSlopePct] = useState(8);

  // Map state
  const [terrain3d, setTerrain3d] = useState(true);
  const [layers, setLayers] = useState<LayerVisibility & { solar: boolean }>({
    solar: true,
    grid: true,
    water: true,
    environment: true,
    terrain: false,
  });
  const [overlays, setOverlays] = useState<OverlayData | null>(null);
  const [flyTo, setFlyTo] = useState<{ center: LatLng; zoom?: number } | null>(null);

  // Search
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>();

  // Coordinates entry
  const [latInput, setLatInput] = useState("");
  const [lngInput, setLngInput] = useState("");

  // Analysis
  const [analyzing, setAnalyzing] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Deep link from saved drafts: /studio?lat=..&lng=..&mw=..
  useEffect(() => {
    const lat = Number(search.get("lat"));
    const lng = Number(search.get("lng"));
    if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
      const p = { lat, lng };
      setPoint(p);
      setLatInput(lat.toFixed(5));
      setLngInput(lng.toFixed(5));
      setFlyTo({ center: p, zoom: 13 });
      const mw = Number(search.get("mw"));
      if (Number.isFinite(mw) && mw >= 5) setTargetMw(Math.min(500, mw));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const effectivePoint =
    polygon.length >= 3 ? polygonCentroid(polygon) : point;
  const areaHa =
    polygon.length >= 3
      ? polygonAreaHa(polygon)
      : Math.max(20, targetMw * 2); // ~2 ha/MW default footprint for a point pick

  const handlePick = useCallback((p: LatLng) => {
    setPoint(p);
    setPolygon([]);
    setReport(null);
    setOverlays(null);
    setLatInput(p.lat.toFixed(5));
    setLngInput(p.lng.toFixed(5));
    setPlaceName("");
  }, []);

  const handlePolygonChange = useCallback((ring: LatLng[]) => {
    setPolygon(ring);
    setReport(null);
  }, []);

  const handlePolygonComplete = useCallback(() => {
    setMode("pin");
  }, []);

  // Debounced place search
  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (query.trim().length < 3) {
      setResults([]);
      return;
    }
    searchTimer.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
        const json = await res.json();
        setResults(json.results ?? []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 450);
    return () => searchTimer.current && clearTimeout(searchTimer.current);
  }, [query]);

  const goToResult = (r: GeocodeResult) => {
    const p = { lat: r.lat, lng: r.lng };
    setResults([]);
    setQuery(r.name.split(",")[0]);
    setPlaceName(r.name.split(",").slice(0, 2).join(","));
    setPoint(p);
    setPolygon([]);
    setReport(null);
    setLatInput(p.lat.toFixed(5));
    setLngInput(p.lng.toFixed(5));
    setFlyTo({ center: p, zoom: 13 });
  };

  const goToCoords = () => {
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
      return;
    const p = { lat, lng };
    setPoint(p);
    setPolygon([]);
    setReport(null);
    setPlaceName("");
    setFlyTo({ center: p, zoom: 13 });
  };

  const analyze = async () => {
    if (!effectivePoint) return;
    setAnalyzing(true);
    setError(null);
    setReport(null);

    // Overlays fetch runs alongside the analysis.
    fetch(`/api/overlays?lat=${effectivePoint.lat}&lng=${effectivePoint.lng}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && !d.error && setOverlays(d))
      .catch(() => {});

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          point: effectivePoint,
          polygon: polygon.length >= 3 ? polygon : undefined,
          areaHa,
          targetMw,
          technology,
          maxSlopePct,
          placeName: placeName || undefined,
        }),
      });
      if (!res.ok) throw new Error((await res.json())?.error ?? "Analysis failed");
      const rpt: Report = await res.json();
      setReport(rpt);
      saveReport(rpt);
    } catch (e: any) {
      setError(e?.message ?? "Analysis failed — please retry");
    } finally {
      setAnalyzing(false);
    }
  };

  const saveDraftSite = () => {
    if (!effectivePoint) return;
    saveDraft({
      id: `draft_${Date.now().toString(36)}`,
      name: placeName || `${effectivePoint.lat.toFixed(4)}, ${effectivePoint.lng.toFixed(4)}`,
      lat: effectivePoint.lat,
      lng: effectivePoint.lng,
      targetMw,
      savedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="relative flex h-[calc(100dvh-4rem)] overflow-hidden">
      {/* ── Left control panel ─────────────────────────────────────────── */}
      <aside className="z-20 flex w-80 shrink-0 flex-col gap-5 overflow-y-auto border-r border-ink-800 bg-ink-900/95 p-4 backdrop-blur">
        <section>
          <Label>Find a location</Label>
          <div className="relative">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search place or address…"
              className="w-full rounded-md border border-ink-700 bg-ink-850 px-3 py-2 text-sm text-ink-100 placeholder:text-ink-500 focus:border-solar-500 focus:outline-none"
            />
            {searching && (
              <span className="absolute right-3 top-2.5 text-xs text-ink-500">…</span>
            )}
            {results.length > 0 && (
              <ul className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-ink-700 bg-ink-850 shadow-xl">
                {results.map((r, i) => (
                  <li key={i}>
                    <button
                      onClick={() => goToResult(r)}
                      className="block w-full px-3 py-2 text-left text-xs text-ink-200 hover:bg-ink-800"
                    >
                      {r.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={latInput}
              onChange={(e) => setLatInput(e.target.value)}
              placeholder="Latitude"
              className="w-1/2 rounded-md border border-ink-700 bg-ink-850 px-2.5 py-1.5 font-mono text-xs text-ink-100 placeholder:text-ink-500 focus:border-solar-500 focus:outline-none"
            />
            <input
              value={lngInput}
              onChange={(e) => setLngInput(e.target.value)}
              placeholder="Longitude"
              className="w-1/2 rounded-md border border-ink-700 bg-ink-850 px-2.5 py-1.5 font-mono text-xs text-ink-100 placeholder:text-ink-500 focus:border-solar-500 focus:outline-none"
            />
            <button
              onClick={goToCoords}
              className="rounded-md border border-ink-600 px-2.5 text-xs text-ink-200 hover:border-solar-500 hover:text-solar-400"
              title="Go to coordinates"
            >
              Go
            </button>
          </div>
        </section>

        <section>
          <Label>Selection mode</Label>
          <div className="grid grid-cols-2 gap-1 rounded-md border border-ink-700 bg-ink-850 p-1">
            <ModeButton active={mode === "pin"} onClick={() => setMode("pin")}>
              Drop a pin
            </ModeButton>
            <ModeButton
              active={mode === "draw"}
              onClick={() => {
                setMode("draw");
                setPolygon([]);
                setPoint(null);
                setReport(null);
              }}
            >
              Draw area
            </ModeButton>
          </div>
          {mode === "draw" && (
            <p className="mt-2 text-[11px] leading-relaxed text-ink-400">
              Click to add vertices, double-click to finish.{" "}
              {polygon.length > 0 && (
                <button className="text-solar-400 underline" onClick={() => setPolygon([])}>
                  Clear ({polygon.length})
                </button>
              )}
            </p>
          )}
          {polygon.length >= 3 && (
            <p className="mt-1.5 font-mono text-[11px] text-ink-300">
              Area: {polygonAreaHa(polygon).toFixed(0)} ha
            </p>
          )}
        </section>

        <section>
          <Label>Project parameters</Label>
          <div className="space-y-3 rounded-md border border-ink-700 bg-ink-850 p-3">
            <div>
              <div className="flex items-center justify-between text-xs text-ink-300">
                <span>Target capacity</span>
                <span className="font-mono text-ink-100">{targetMw} MW</span>
              </div>
              <input
                type="range"
                min={5}
                max={500}
                step={5}
                value={targetMw}
                onChange={(e) => setTargetMw(Number(e.target.value))}
                className="mt-1.5 w-full accent-solar-500"
              />
            </div>
            <div>
              <div className="mb-1.5 text-xs text-ink-300">Technology</div>
              <div className="grid grid-cols-2 gap-1 rounded border border-ink-700 p-0.5">
                <ModeButton active={technology === "fixed"} onClick={() => setTechnology("fixed")} small>
                  Fixed tilt
                </ModeButton>
                <ModeButton active={technology === "tracker"} onClick={() => setTechnology("tracker")} small>
                  Single-axis
                </ModeButton>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs text-ink-300">
                <span>Max acceptable slope</span>
                <span className="font-mono text-ink-100">{maxSlopePct}%</span>
              </div>
              <input
                type="range"
                min={3}
                max={20}
                value={maxSlopePct}
                onChange={(e) => setMaxSlopePct(Number(e.target.value))}
                className="mt-1.5 w-full accent-solar-500"
              />
            </div>
          </div>
        </section>

        <section>
          <Label>Map layers</Label>
          <div className="space-y-1 rounded-md border border-ink-700 bg-ink-850 p-2">
            <LayerToggle
              label="Solar resource (point)"
              hint="GHI badge at selection"
              checked={layers.solar}
              onChange={(v) => setLayers({ ...layers, solar: v })}
            />
            <LayerToggle
              label="Grid infrastructure"
              hint="OSM lines & substations"
              checked={layers.grid}
              onChange={(v) => setLayers({ ...layers, grid: v })}
              swatch="#f0ae45"
            />
            <LayerToggle
              label="Environmental constraints"
              hint="Protected areas"
              checked={layers.environment}
              onChange={(v) => setLayers({ ...layers, environment: v })}
              swatch="#3da06b"
            />
            <LayerToggle
              label="Water bodies"
              hint="Rivers, lakes, wetlands"
              checked={layers.water}
              onChange={(v) => setLayers({ ...layers, water: v })}
              swatch="#3f8fd2"
            />
            <LayerToggle
              label="Terrain hillshade"
              checked={layers.terrain}
              onChange={(v) => setLayers({ ...layers, terrain: v })}
            />
            <LayerToggle
              label="3D terrain"
              hint="Tilt to see relief"
              checked={terrain3d}
              onChange={setTerrain3d}
            />
          </div>
          {overlays === null && report && (
            <p className="mt-1.5 text-[10px] text-ink-500">
              Overlay geometries still loading from OpenStreetMap…
            </p>
          )}
        </section>

        <div className="mt-auto space-y-2 pb-2">
          {effectivePoint && (
            <button
              onClick={saveDraftSite}
              className="w-full rounded-md border border-ink-600 py-2 text-xs text-ink-300 hover:border-ink-400 hover:text-ink-100"
            >
              Save as draft site
            </button>
          )}
          <button
            onClick={analyze}
            disabled={!effectivePoint || analyzing}
            className="w-full rounded-md bg-solar-500 py-2.5 text-sm font-semibold text-ink-950 transition-colors hover:bg-solar-400 disabled:cursor-not-allowed disabled:bg-ink-700 disabled:text-ink-400"
          >
            {analyzing ? "Analyzing site…" : "Analyze this site"}
          </button>
          {error && <p className="text-xs text-bad">{error}</p>}
          {!effectivePoint && (
            <p className="text-center text-[11px] text-ink-500">
              Click the map or search to select a site
            </p>
          )}
        </div>
      </aside>

      {/* ── Map viewport ───────────────────────────────────────────────── */}
      <div className="relative min-w-0 flex-1">
        <MapView
          mode={mode}
          point={point}
          polygon={polygon}
          terrain3d={terrain3d}
          layers={layers}
          overlays={overlays}
          flyTo={flyTo}
          onPick={handlePick}
          onPolygonChange={handlePolygonChange}
          onPolygonComplete={handlePolygonComplete}
        />

        {/* Solar resource point badge */}
        {layers.solar && report && (
          <div className="absolute left-4 top-4 rounded-lg border border-ink-700 bg-ink-950/85 px-3.5 py-2.5 backdrop-blur">
            <div className="text-[10px] uppercase tracking-widest text-ink-400">
              Solar resource · NASA POWER {report.solar.source === "live" ? "(live)" : "(est.)"}
            </div>
            <div className="mt-0.5 font-mono text-lg text-solar-300">
              {report.solar.ghiAnnual} <span className="text-xs text-ink-300">kWh/m²/day GHI</span>
            </div>
          </div>
        )}

        {analyzing && (
          <div className="absolute inset-x-0 top-0 z-10">
            <div className="h-0.5 animate-pulse-soft bg-solar-500" />
            <div className="mx-auto mt-4 w-fit rounded-full border border-ink-700 bg-ink-950/85 px-4 py-1.5 text-xs text-ink-200 backdrop-blur">
              Querying NASA POWER · OpenStreetMap · Copernicus DEM…
            </div>
          </div>
        )}
      </div>

      {/* ── Right preview sidebar ──────────────────────────────────────── */}
      {report && (
        <aside className="z-20 flex w-[22rem] shrink-0 flex-col overflow-y-auto border-l border-ink-800 bg-ink-900/95 backdrop-blur">
          <div className="border-b border-ink-800 p-5 text-center">
            <ScoreGauge score={report.score} />
            <p
              className={`mt-2 text-sm font-medium ${
                report.verdict === "Highly Recommended"
                  ? "text-good"
                  : report.verdict === "Recommended with Conditions"
                    ? "text-warn"
                    : "text-bad"
              }`}
            >
              {report.verdict}
            </p>
            <p className="mt-1 text-xs text-ink-400">
              {report.site.placeName ||
                `${report.site.point.lat.toFixed(4)}, ${report.site.point.lng.toFixed(4)}`}
              {!report.site.inAfrica && " · outside Africa — analysis still valid"}
            </p>
          </div>

          {/* Real headline stats — deliberately not blurred */}
          <div className="grid grid-cols-3 divide-x divide-ink-800 border-b border-ink-800 text-center">
            <Stat
              label="GHI"
              value={report.solar.ghiAnnual.toFixed(1)}
              unit="kWh/m²/d"
              live={report.solar.source === "live"}
            />
            <Stat
              label="Avg slope"
              value={report.terrain.slopeAvgPct.toFixed(1)}
              unit="%"
              live={report.terrain.source === "live"}
            />
            <Stat
              label="Grid dist."
              value={report.grid.nearestLineKm != null ? report.grid.nearestLineKm.toFixed(1) : "—"}
              unit="km"
              live={report.grid.source === "live"}
            />
          </div>

          {/* Locked preview of the full report's depth */}
          <div className="space-y-3 p-4">
            <Locked locked compact>
              <div className="rounded-md border border-ink-700 bg-ink-850 p-3">
                <p className="text-xs font-medium text-ink-200">Fatal Flaw Check</p>
                <p className="mt-1 text-xs text-ink-400">
                  {report.fatalFlaws.length > 0
                    ? `${report.fatalFlaws.length} issue(s) flagged — full detail in report`
                    : "Checks across protected areas, resource, slope, grid distance and buildable area"}
                </p>
                <div className="mt-2 h-8 rounded bg-ink-800" />
              </div>
            </Locked>
            <Locked locked compact>
              <div className="rounded-md border border-ink-700 bg-ink-850 p-3">
                <p className="text-xs font-medium text-ink-200">
                  Annual yield · {report.site.targetMw} MW
                </p>
                <p className="mt-1 font-mono text-lg text-ink-100">
                  {report.solar.annualYieldGwhLow}–{report.solar.annualYieldGwhHigh} GWh/yr
                </p>
                <div className="mt-2 h-14 rounded bg-ink-800" />
              </div>
            </Locked>
            <Locked locked compact>
              <div className="rounded-md border border-ink-700 bg-ink-850 p-3">
                <p className="text-xs font-medium text-ink-200">Financial snapshot</p>
                <p className="mt-1 text-xs text-ink-400">
                  Indicative CAPEX, capacity factor and LCOE range
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <div className="h-10 rounded bg-ink-800" />
                  <div className="h-10 rounded bg-ink-800" />
                  <div className="h-10 rounded bg-ink-800" />
                </div>
              </div>
            </Locked>
            <Locked locked compact>
              <div className="rounded-md border border-ink-700 bg-ink-850 p-3">
                <p className="text-xs font-medium text-ink-200">
                  Terrain cross-section · Environment · Water · Land · Climate
                </p>
                <div className="mt-2 h-20 rounded bg-ink-800" />
              </div>
            </Locked>
          </div>

          {/* Paywall CTA — explicit about price and contents */}
          <div className="mt-auto border-t border-ink-800 p-4">
            <div className="rounded-lg border border-solar-500/40 bg-solar-500/10 p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-ink-100">Full report</span>
                <span className="text-right">
                  <span className="font-mono text-lg text-solar-300">{fmtUsd(REPORT_PRICE_USD)}</span>
                  <span className="block text-[10px] text-ink-400">≈ {fmtZmw(priceZmw())} · one-off</span>
                </span>
              </div>
              <ul className="mt-2.5 space-y-1 text-[11px] text-ink-300">
                <li>• Full 8-section technical report</li>
                <li>• Fatal-flaw check with exact triggers</li>
                <li>• Financial snapshot (CAPEX, CF, LCOE)</li>
                <li>• PDF download + saved to your account</li>
                <li>• AI Site Consultant for this report</li>
              </ul>
              {isPurchased(report.id) ? (
                <Link
                  href={`/report/${report.id}`}
                  className="mt-3 block w-full rounded-md bg-good py-2 text-center text-sm font-semibold text-ink-950"
                >
                  Purchased — open full report
                </Link>
              ) : (
                <button
                  onClick={() => router.push(`/checkout/${report.id}`)}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-solar-500 py-2 text-sm font-semibold text-ink-950 hover:bg-solar-400"
                >
                  <LockIcon /> Unlock full report
                </button>
              )}
              <Link
                href={`/report/${report.id}`}
                className="mt-2 block text-center text-[11px] text-ink-400 underline hover:text-ink-200"
              >
                View free preview page
              </Link>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-ink-400">
      {children}
    </p>
  );
}

function ModeButton({
  active,
  onClick,
  children,
  small = false,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  small?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded ${small ? "py-1 text-[11px]" : "py-1.5 text-xs"} font-medium transition-colors ${
        active ? "bg-solar-500 text-ink-950" : "text-ink-300 hover:text-ink-100"
      }`}
    >
      {children}
    </button>
  );
}

function LayerToggle({
  label,
  hint,
  checked,
  onChange,
  swatch,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  swatch?: string;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between rounded px-1.5 py-1.5 hover:bg-ink-800/60">
      <span className="flex items-center gap-2">
        {swatch && (
          <span className="h-2 w-2 rounded-full" style={{ background: swatch }} />
        )}
        <span className="text-xs text-ink-200">{label}</span>
        {hint && <span className="text-[10px] text-ink-500">{hint}</span>}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-solar-500"
      />
    </label>
  );
}

function Stat({
  label,
  value,
  unit,
  live,
}: {
  label: string;
  value: string;
  unit: string;
  live: boolean;
}) {
  return (
    <div className="px-2 py-3">
      <p className="text-[10px] uppercase tracking-widest text-ink-400">{label}</p>
      <p className="mt-0.5 font-mono text-xl text-ink-50">{value}</p>
      <p className="text-[10px] text-ink-400">
        {unit} · {live ? <span className="text-good">live</span> : <span className="text-warn">est.</span>}
      </p>
    </div>
  );
}
