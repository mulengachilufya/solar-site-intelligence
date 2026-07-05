import type {
  FatalFlaw,
  Report,
  ScoreBreakdown,
  SiteSelection,
  Verdict,
} from "./types";

type Sections = Pick<
  Report,
  | "solar"
  | "terrain"
  | "grid"
  | "environment"
  | "water"
  | "land"
  | "climate"
>;

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/** Linear ramp: value at `bad` → 0, at `good` → 100 (works descending too). */
function ramp(value: number, bad: number, good: number): number {
  return clamp(((value - bad) / (good - bad)) * 100);
}

export function computeScore(site: SiteSelection, s: Sections) {
  // Component scores calibrated for utility-scale PV screening in African
  // markets: grid distance is weighted heavier than in US-centric tools
  // because interconnection is routinely the binding constraint.
  const solarScore = ramp(s.solar.ghiAnnual, 3.5, 6.2);

  const slopeScore = ramp(-s.terrain.slopeAvgPct, -site.maxSlopePct * 1.5, -1);
  const buildableScore = ramp(s.terrain.buildableAreaPct, 30, 95);
  const terrainScore = 0.6 * slopeScore + 0.4 * buildableScore;

  // With live data, a null distance means "nothing found in the search
  // radius" and is penalized hard. If the service was unreachable
  // (source: estimated), score the component neutrally instead of
  // fabricating a penalty.
  let gridScore: number;
  if (s.grid.source === "live") {
    const lineKm = s.grid.nearestLineKm ?? 100;
    const roadKm = s.grid.nearestRoadKm ?? 50;
    gridScore = 0.75 * ramp(-lineKm, -60, -1) + 0.25 * ramp(-roadKm, -30, -0.5);
  } else {
    gridScore = 50;
  }

  let envScore: number;
  if (s.environment.intersectsProtected) envScore = 0;
  else if (s.environment.nearestProtected) {
    envScore = ramp(s.environment.nearestProtected.distanceKm, 0.5, 15);
  } else envScore = 90;

  const waterScore =
    s.water.floodProxy === "elevated" ? 30 : s.water.floodProxy === "moderate" ? 65 : 95;

  const settlementKm = s.land.nearestSettlement?.distanceKm ?? 40;
  const accessScore =
    s.land.roadAccess === "good" ? 90 : s.land.roadAccess === "moderate" ? 60 : 30;
  const landScore = 0.5 * accessScore + 0.5 * ramp(-Math.abs(settlementKm - 8), -30, 0);

  const heatPenalty = clamp((s.climate.tempMaxC - 38) * 6, 0, 40);
  const climateScore = clamp(85 - heatPenalty - s.climate.riskFlags.length * 5);

  const breakdown: ScoreBreakdown[] = [
    { key: "solar", label: "Solar Resource", score: Math.round(solarScore), weight: 0.25 },
    { key: "grid", label: "Grid & Infrastructure", score: Math.round(gridScore), weight: 0.2 },
    { key: "terrain", label: "Terrain & Engineering", score: Math.round(terrainScore), weight: 0.15 },
    { key: "environment", label: "Environmental", score: Math.round(envScore), weight: 0.15 },
    { key: "land", label: "Land & Access", score: Math.round(landScore), weight: 0.1 },
    { key: "climate", label: "Climate Risk", score: Math.round(climateScore), weight: 0.1 },
    { key: "water", label: "Water & Flood", score: Math.round(waterScore), weight: 0.05 },
  ];

  const score = Math.round(
    breakdown.reduce((sum, b) => sum + b.score * b.weight, 0)
  );

  const fatalFlaws = findFatalFlaws(site, s);

  let verdict: Verdict;
  if (fatalFlaws.length > 0 || score < 45) verdict = "Not Recommended";
  else if (score >= 70) verdict = "Highly Recommended";
  else verdict = "Recommended with Conditions";

  return { score, verdict, breakdown, fatalFlaws };
}

function findFatalFlaws(site: SiteSelection, s: Sections): FatalFlaw[] {
  const flaws: FatalFlaw[] = [];

  if (s.environment.intersectsProtected) {
    flaws.push({
      code: "PROTECTED_AREA",
      title: "Site intersects a protected area",
      detail: `The selected area overlaps ${s.environment.nearestProtected?.name ?? "a mapped protected area"}. Development inside protected boundaries is a hard stop in nearly every African jurisdiction.`,
    });
  }

  // Resource and grid flaws only fire on live data — flagging a "fatal" issue
  // off a fallback estimate would be overclaiming precision we don't have.
  if (s.solar.source === "live" && s.solar.ghiAnnual > 0 && s.solar.ghiAnnual < 3.5) {
    flaws.push({
      code: "LOW_RESOURCE",
      title: "Solar resource below bankable threshold",
      detail: `Annual GHI of ${s.solar.ghiAnnual.toFixed(2)} kWh/m²/day is below the ~3.5 kWh/m²/day floor generally required for a financeable utility-scale project.`,
    });
  }

  if (s.terrain.slopeAvgPct > site.maxSlopePct * 2) {
    flaws.push({
      code: "SLOPE",
      title: "Average slope far exceeds stated limit",
      detail: `Average slope of ${s.terrain.slopeAvgPct.toFixed(1)}% is more than double your maximum acceptable slope of ${site.maxSlopePct}%. Earthworks would dominate project cost.`,
    });
  }

  if (s.grid.source === "live" && (s.grid.nearestLineKm ?? Infinity) > 60) {
    flaws.push({
      code: "GRID_DISTANCE",
      title: "No mapped transmission within 60 km",
      detail:
        "No transmission line appears within a 60 km radius in mapped data. A dedicated line of that length typically kills project economics at this scale unless a wheeling or anchor-offtake structure exists. Note: OSM coverage of rural grid assets is incomplete — verify against the utility's network map.",
    });
  }

  if (s.terrain.buildableAreaPct < 15) {
    flaws.push({
      code: "BUILDABLE",
      title: "Insufficient buildable area",
      detail: `Less than 15% of the selected area is buildable at your ${site.maxSlopePct}% slope limit.`,
    });
  }

  return flaws;
}

export function writeSummaryProse(
  site: SiteSelection,
  s: Sections,
  score: number,
  verdict: Verdict,
  fatalFlaws: FatalFlaw[]
): string {
  const loc = site.placeName || `${site.point.lat.toFixed(4)}, ${site.point.lng.toFixed(4)}`;
  const ghi = s.solar.ghiAnnual.toFixed(1);
  const parts: string[] = [];

  parts.push(
    `This ${site.areaHa.toFixed(0)}-hectare site near ${loc} scores ${score}/100 for a ${site.targetMw} MW ${site.technology === "tracker" ? "single-axis tracking" : "fixed-tilt"} solar development.`
  );

  if (fatalFlaws.length > 0) {
    parts.push(
      `The assessment identified ${fatalFlaws.length} fatal ${fatalFlaws.length === 1 ? "flaw" : "flaws"} — most critically, ${fatalFlaws[0].title.toLowerCase()} — which should be resolved or ruled out before any further spend on this location.`
    );
  } else {
    parts.push(
      `No fatal flaws were detected across protected-area, resource, slope, buildable-area and grid-distance checks.`
    );
  }

  parts.push(
    `The solar resource averages ${ghi} kWh/m²/day, supporting an estimated specific yield of about ${Math.round(s.solar.specificYield)} kWh/kWp per year, with average terrain slope of ${s.terrain.slopeAvgPct.toFixed(1)}% and roughly ${s.terrain.buildableAreaPct.toFixed(0)}% of the area buildable at your ${site.maxSlopePct}% slope limit.`
  );

  const lineKm = s.grid.nearestLineKm;
  if (lineKm != null) {
    parts.push(
      `The nearest mapped transmission infrastructure is ${lineKm.toFixed(1)} km away, which we rate as a ${s.grid.interconnectionRating} interconnection prospect${s.grid.nearestRoadKm != null ? `, with road access ${s.grid.nearestRoadKm.toFixed(1)} km from the site` : ""}.`
    );
  } else {
    parts.push(
      `No transmission infrastructure was found in mapped data within the search radius — treat grid access as the primary open question for this site.`
    );
  }

  if (verdict === "Highly Recommended") {
    parts.push(
      `On balance this site merits advancing to land-securing conversations and a formal grid-connection enquiry.`
    );
  } else if (verdict === "Recommended with Conditions") {
    parts.push(
      `The site is workable, but the conditions flagged in the sections below should shape your next diligence steps before committing development capital.`
    );
  } else {
    parts.push(
      `We would not advance this site while the issues above stand; screening alternative land nearby may be a better use of development budget.`
    );
  }

  return parts.join(" ");
}
