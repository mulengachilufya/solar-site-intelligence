import { distanceToLineKm, haversineKm } from "../geo";
import type {
  EnvironmentSection,
  GridSection,
  LandSection,
  LatLng,
  NearFeature,
  WaterSection,
} from "../types";

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

interface OsmElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  geometry?: { lat: number; lon: number }[];
  tags?: Record<string, string>;
}

/**
 * One combined Overpass query (live, keyless) for everything OSM gives us:
 * transmission lines & substations, roads, water bodies, settlements, and
 * protected-area boundaries around the site.
 */
export async function fetchOsmContext(
  p: LatLng,
  signal?: AbortSignal
): Promise<OsmElement[]> {
  const q = `
[out:json][timeout:25];
(
  way(around:60000,${p.lat},${p.lng})["power"="line"];
  way(around:60000,${p.lat},${p.lng})["power"="minor_line"];
  node(around:60000,${p.lat},${p.lng})["power"="substation"];
  way(around:60000,${p.lat},${p.lng})["power"="substation"];
  way(around:25000,${p.lat},${p.lng})["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified)$"];
  way(around:15000,${p.lat},${p.lng})["natural"="water"];
  way(around:15000,${p.lat},${p.lng})["waterway"~"^(river|stream|canal)$"];
  way(around:15000,${p.lat},${p.lng})["natural"="wetland"];
  node(around:30000,${p.lat},${p.lng})["place"~"^(city|town|village)$"];
  way(around:20000,${p.lat},${p.lng})["boundary"="protected_area"];
  relation(around:20000,${p.lat},${p.lng})["boundary"="protected_area"];
  way(around:20000,${p.lat},${p.lng})["leisure"="nature_reserve"];
  relation(around:20000,${p.lat},${p.lng})["leisure"="nature_reserve"];
);
out tags geom center 800;`;

  let lastErr: unknown;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        body: "data=" + encodeURIComponent(q),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        signal,
      });
      if (!res.ok) throw new Error(`Overpass ${res.status}`);
      const json = await res.json();
      return (json.elements ?? []) as OsmElement[];
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Overpass unavailable");
}

function elementDistanceKm(p: LatLng, el: OsmElement): number {
  if (el.geometry?.length) {
    return distanceToLineKm(
      p,
      el.geometry.map((g) => ({ lat: g.lat, lng: g.lon }))
    );
  }
  const c = el.center ?? (el.lat != null ? { lat: el.lat, lon: el.lon! } : null);
  if (!c) return Infinity;
  return haversineKm(p, { lat: c.lat, lng: c.lon });
}

function nearest(p: LatLng, els: OsmElement[]): { el: OsmElement; km: number } | null {
  let best: { el: OsmElement; km: number } | null = null;
  for (const el of els) {
    const km = elementDistanceKm(p, el);
    if (km < (best?.km ?? Infinity)) best = { el, km };
  }
  return best;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

export function buildGridSection(p: LatLng, els: OsmElement[]): GridSection {
  const lines = els.filter(
    (e) => e.tags?.power === "line" || e.tags?.power === "minor_line"
  );
  const subs = els.filter((e) => e.tags?.power === "substation");
  const roads = els.filter((e) => e.tags?.highway);

  const nLine = nearest(p, lines);
  const nSub = nearest(p, subs);
  const nRoad = nearest(p, roads);

  const lineKm = nLine ? r1(nLine.km) : null;
  const rating: GridSection["interconnectionRating"] =
    lineKm == null ? "unknown" : lineKm <= 5 ? "near" : lineKm <= 25 ? "moderate" : "far";

  return {
    source: "live",
    nearestLineKm: lineKm,
    nearestLineVoltage: nLine?.el.tags?.voltage
      ? `${Math.round(Number(nLine.el.tags.voltage.split(";")[0]) / 1000)} kV`
      : null,
    nearestSubstationKm: nSub ? r1(nSub.km) : null,
    nearestSubstationName: nSub?.el.tags?.name ?? null,
    nearestRoadKm: nRoad ? r1(nRoad.km) : null,
    nearestRoadType: nRoad?.el.tags?.highway ?? null,
    interconnectionRating: rating,
  };
}

export function buildWaterSection(
  p: LatLng,
  els: OsmElement[],
  elevationAboveMin: number
): WaterSection {
  const water = els.filter(
    (e) => e.tags?.natural === "water" || e.tags?.waterway || e.tags?.natural === "wetland"
  );
  const n = nearest(p, water);
  const km = n ? r1(n.km) : null;

  // Basic flood proxy: proximity to water combined with how low the site sits
  // relative to its surroundings. Honest heuristic, labeled as such in the UI.
  let flood: WaterSection["floodProxy"] = "low";
  if (km != null && km < 0.5) flood = "elevated";
  else if (km != null && km < 2 && elevationAboveMin < 5) flood = "elevated";
  else if (km != null && km < 3) flood = "moderate";

  const type = n?.el.tags?.waterway
    ? n.el.tags.waterway
    : n?.el.tags?.natural === "wetland"
      ? "wetland"
      : n
        ? "water body"
        : null;

  return {
    source: "live",
    nearestWaterKm: km,
    nearestWaterName: n?.el.tags?.name ?? null,
    nearestWaterType: type,
    floodProxy: flood,
    floodNote:
      flood === "elevated"
        ? "Site is close to mapped water and sits low relative to surrounding terrain. Commission proper hydrological study before layout design."
        : flood === "moderate"
          ? "Mapped water within ~3 km. Standard drainage design should suffice, verify in wet season."
          : "No mapped water hazard in immediate proximity. This is a proximity proxy, not a hydraulic flood model.",
  };
}

export function buildLandSection(p: LatLng, els: OsmElement[]): LandSection {
  const places = els.filter((e) => e.tags?.place);
  const roads = els.filter((e) => e.tags?.highway);

  const nPlace = nearest(p, places);
  const nRoad = nearest(p, roads);

  const roadKm = nRoad?.km ?? Infinity;
  const majorRoad = ["motorway", "trunk", "primary", "secondary"].includes(
    nRoad?.el.tags?.highway ?? ""
  );
  const roadAccess: LandSection["roadAccess"] =
    roadKm <= 3 && majorRoad ? "good" : roadKm <= 10 ? "moderate" : "poor";

  const settlement: NearFeature | null = nPlace
    ? {
        name: nPlace.el.tags?.name ?? "Unnamed settlement",
        distanceKm: r1(nPlace.km),
        type: nPlace.el.tags?.place ?? "settlement",
      }
    : null;

  return {
    source: "live",
    nearestSettlement: settlement,
    roadAccess,
    landHint: settlement
      ? `Nearest ${settlement.type} is ${settlement.name}, ${settlement.distanceKm} km away. Land in this zone is typically ${settlement.distanceKm < 5 ? "peri-urban — expect competing use and higher acquisition complexity" : "rural — customary or state tenure likely; verify with the local lands office"}.`
      : "No mapped settlement within 30 km — remote land, likely customary or state tenure. Verify tenure with the national lands authority.",
  };
}

/** OSM-based protected-area check (fallback when no WDPA token is set). */
export function buildEnvironmentFromOsm(
  p: LatLng,
  els: OsmElement[]
): EnvironmentSection {
  const prot = els.filter(
    (e) => e.tags?.boundary === "protected_area" || e.tags?.leisure === "nature_reserve"
  );
  const n = nearest(p, prot);
  const km = n ? r1(n.km) : null;
  const intersects = km != null && km < 0.05;

  const nearestFeature: NearFeature | null = n
    ? {
        name: n.el.tags?.name ?? "Unnamed protected area",
        distanceKm: km!,
        type: n.el.tags?.protection_title ?? n.el.tags?.designation ?? "protected area",
      }
    : null;

  const sensitivity: EnvironmentSection["sensitivity"] = intersects
    ? "high"
    : km != null && km < 5
      ? "high"
      : km != null && km < 15
        ? "moderate"
        : "low";

  return {
    source: "live",
    intersectsProtected: intersects,
    nearestProtected: nearestFeature,
    sensitivity,
    notes: intersects
      ? "The site boundary touches a mapped protected area (OpenStreetMap data). Treat as a hard constraint pending official WDPA verification."
      : nearestFeature
        ? `Nearest protected area is ${nearestFeature.name}, ${nearestFeature.distanceKm} km away (OpenStreetMap data). ${sensitivity === "high" ? "Buffer-zone rules may apply — check with the environmental agency." : "No buffer conflict expected at this distance."}`
        : "No protected areas mapped within 20 km in OpenStreetMap data. A formal EIA screening is still required before development.",
  };
}
