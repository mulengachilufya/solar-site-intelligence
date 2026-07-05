import { isInAfrica } from "./geo";
import { buildFinancialSnapshot } from "./financial";
import { computeScore, writeSummaryProse } from "./scoring";
import { buildTerrainSection } from "./sources/elevation";
import {
  buildClimateSection,
  buildSolarSection,
  fetchPowerClimatology,
} from "./sources/nasa";
import {
  buildEnvironmentFromOsm,
  buildGridSection,
  buildLandSection,
  buildWaterSection,
  fetchOsmContext,
} from "./sources/overpass";
import { buildEnvironmentFromWdpa } from "./sources/wdpa";
import type {
  ClimateSection,
  EnvironmentSection,
  GridSection,
  LandSection,
  Report,
  SiteSelection,
  SolarSection,
  TerrainSection,
  WaterSection,
} from "./types";

/**
 * Full site analysis. Each pipeline runs live with a timeout; if a pipeline
 * fails, a clearly-labeled regional estimate (`source: "estimated"`) fills the
 * section so the report never silently mixes real and fake numbers.
 */
export async function analyzeSite(input: {
  point: { lat: number; lng: number };
  polygon?: { lat: number; lng: number }[];
  areaHa: number;
  targetMw: number;
  technology: "fixed" | "tracker";
  maxSlopePct: number;
  placeName?: string;
}): Promise<Report> {
  const site: SiteSelection = {
    point: input.point,
    polygon: input.polygon,
    areaHa: Math.max(1, input.areaHa),
    targetMw: Math.min(2000, Math.max(1, input.targetMw)),
    technology: input.technology,
    maxSlopePct: Math.min(30, Math.max(2, input.maxSlopePct)),
    placeName: input.placeName,
    inAfrica: isInAfrica(input.point),
  };

  const withTimeout = <T>(p: Promise<T>, ms: number): Promise<T> => {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("timeout")), ms);
      p.then(
        (v) => {
          clearTimeout(t);
          resolve(v);
        },
        (e) => {
          clearTimeout(t);
          reject(e);
        }
      );
    });
  };

  const [powerRes, osmRes, terrainRes, wdpaRes] = await Promise.allSettled([
    withTimeout(fetchPowerClimatology(site.point.lat, site.point.lng), 15000),
    withTimeout(fetchOsmContext(site.point), 30000),
    withTimeout(
      buildTerrainSection(site.point, site.areaHa, site.maxSlopePct),
      15000
    ),
    withTimeout(buildEnvironmentFromWdpa(site.point), 12000),
  ]);

  // ── Solar + climate (NASA POWER) ──────────────────────────────────────────
  let solar: SolarSection;
  let climate: ClimateSection;
  if (powerRes.status === "fulfilled") {
    solar = buildSolarSection(powerRes.value, site.targetMw, site.technology);
    climate = buildClimateSection(powerRes.value);
  } else {
    solar = estimatedSolar(site);
    climate = estimatedClimate(site);
  }

  // ── Terrain (Open-Meteo elevation grid) ───────────────────────────────────
  const terrain: TerrainSection =
    terrainRes.status === "fulfilled" ? terrainRes.value : estimatedTerrain(site);

  // ── OSM-derived sections ──────────────────────────────────────────────────
  let grid: GridSection;
  let water: WaterSection;
  let land: LandSection;
  let envOsm: EnvironmentSection | null = null;
  if (osmRes.status === "fulfilled") {
    const els = osmRes.value;
    grid = buildGridSection(site.point, els);
    water = buildWaterSection(
      site.point,
      els,
      terrain.elevationMean - terrain.elevationMin
    );
    land = buildLandSection(site.point, els);
    envOsm = buildEnvironmentFromOsm(site.point, els);
  } else {
    grid = estimatedGrid();
    water = estimatedWater();
    land = estimatedLand();
  }

  // ── Environment: WDPA when token present, else OSM, else estimate ─────────
  const environment: EnvironmentSection =
    (wdpaRes.status === "fulfilled" ? wdpaRes.value : null) ??
    envOsm ??
    estimatedEnvironment();

  const financial = buildFinancialSnapshot(
    site.targetMw,
    solar.specificYield,
    site.technology
  );

  const sections = { solar, terrain, grid, environment, water, land, climate };
  const { score, verdict, breakdown, fatalFlaws } = computeScore(site, sections);
  const summaryProse = writeSummaryProse(site, sections, score, verdict, fatalFlaws);

  return {
    id: makeId(),
    createdAt: new Date().toISOString(),
    site,
    score,
    verdict,
    summaryProse,
    fatalFlaws,
    breakdown,
    ...sections,
    financial,
  };
}

function makeId(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  let id = "rpt_";
  for (let i = 0; i < 12; i++) {
    id += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return id;
}

// ── Fallback estimates — used ONLY when a live pipeline is unreachable, and
// always labeled `source: "estimated"` so the UI shows the badge. Values are
// regional climatology midpoints, not fabricated precision. ─────────────────

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function estimatedSolar(site: SiteSelection): SolarSection {
  // Latitude-band GHI estimate (Africa averages ~5.5; temperate ~4.0).
  const absLat = Math.abs(site.point.lat);
  const ghi = absLat < 30 ? 5.6 : absLat < 45 ? 4.4 : 3.4;
  const pr = site.technology === "tracker" ? 0.8 : 0.78;
  const gain = site.technology === "tracker" ? 1.18 : 1.0;
  const sy = ghi * 365 * pr * gain;
  const gwh = (sy * site.targetMw * 1000) / 1e6;
  return {
    source: "estimated",
    ghiAnnual: ghi,
    dniAnnual: ghi * 1.05,
    peakSunHours: ghi,
    ghiMonthly: MONTHS.map((m, i) => ({
      month: m,
      value: Math.round((ghi + Math.sin((i / 12) * 2 * Math.PI) * 0.5) * 100) / 100,
    })),
    seasonalVariationPct: 18,
    specificYield: Math.round(sy),
    annualYieldGwhLow: Math.round(gwh * 0.9 * 10) / 10,
    annualYieldGwhHigh: Math.round(gwh * 1.05 * 10) / 10,
  };
}

function estimatedClimate(site: SiteSelection): ClimateSection {
  const absLat = Math.abs(site.point.lat);
  const tMean = absLat < 25 ? 24 : 15;
  return {
    source: "estimated",
    tempMeanC: tMean,
    tempMaxC: tMean + 9,
    tempMinC: tMean - 8,
    rainfallAnnualMm: 800,
    rainfallMonthly: MONTHS.map((m, i) => ({
      month: m,
      value: Math.round(66 + Math.sin((i / 12) * 2 * Math.PI) * 40),
    })),
    tempMonthly: MONTHS.map((m, i) => ({
      month: m,
      value: Math.round((tMean + Math.sin((i / 12) * 2 * Math.PI) * 4) * 10) / 10,
    })),
    riskFlags: ["Live climate service unreachable — values are regional estimates"],
  };
}

function estimatedTerrain(site: SiteSelection): TerrainSection {
  return {
    source: "estimated",
    elevationMean: 1100,
    elevationMin: 1085,
    elevationMax: 1120,
    slopeAvgPct: 2.5,
    slopeMaxPct: 6,
    aspect: "Assumed gently undulating",
    buildableAreaPct: 85,
    buildableAreaHa: Math.round(site.areaHa * 0.85),
    cutFillFlag: "minimal",
    profile: Array.from({ length: 25 }, (_, i) => ({
      distanceKm: Math.round(i * 0.08 * 100) / 100,
      elevation: 1100 + Math.round(Math.sin(i / 4) * 12),
    })),
  };
}

function estimatedGrid(): GridSection {
  return {
    source: "estimated",
    nearestLineKm: null,
    nearestLineVoltage: null,
    nearestSubstationKm: null,
    nearestSubstationName: null,
    nearestRoadKm: null,
    nearestRoadType: null,
    interconnectionRating: "unknown",
  };
}

function estimatedWater(): WaterSection {
  return {
    source: "estimated",
    nearestWaterKm: null,
    nearestWaterName: null,
    nearestWaterType: null,
    floodProxy: "low",
    floodNote:
      "Live hydrology lookup unreachable — no proximity data available. Commission a hydrological screen before layout design.",
  };
}

function estimatedLand(): LandSection {
  return {
    source: "estimated",
    nearestSettlement: null,
    roadAccess: "moderate",
    landHint:
      "Live settlement lookup unreachable. Verify tenure and access with the national lands office.",
  };
}

function estimatedEnvironment(): EnvironmentSection {
  return {
    source: "estimated",
    intersectsProtected: false,
    nearestProtected: null,
    sensitivity: "moderate",
    notes:
      "Protected-area services unreachable at analysis time — no intersection check performed. Re-run the analysis or verify against the national protected-area register before proceeding.",
  };
}
