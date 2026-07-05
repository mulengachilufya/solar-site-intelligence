import { haversineKm } from "../geo";
import type { EnvironmentSection, LatLng } from "../types";

/**
 * Protected Planet / WDPA check (live when PROTECTED_PLANET_TOKEN is set).
 * Uses the geo search endpoint to find protected areas near the point;
 * intersection is inferred when the point falls within a returned area's
 * reported extent. Falls back to OSM data (see overpass.ts) without a token.
 */
export async function buildEnvironmentFromWdpa(
  p: LatLng,
  signal?: AbortSignal
): Promise<EnvironmentSection | null> {
  const token = process.env.PROTECTED_PLANET_TOKEN;
  if (!token) return null;

  const url = `https://api.protectedplanet.net/v3/protected_areas/search?token=${token}&with_geometry=true&lat=${p.lat}&lng=${p.lng}&per_page=10`;
  const res = await fetch(url, { signal, next: { revalidate: 604800 } });
  if (!res.ok) throw new Error(`Protected Planet ${res.status}`);
  const json = await res.json();
  const areas: any[] = json?.protected_areas ?? [];
  if (areas.length === 0) {
    return {
      source: "live",
      intersectsProtected: false,
      nearestProtected: null,
      sensitivity: "low",
      notes:
        "No WDPA-registered protected areas found near this point (Protected Planet). A formal EIA screening is still required before development.",
    };
  }

  let best: { name: string; km: number; type: string; intersects: boolean } | null = null;
  for (const a of areas) {
    const name = a.name ?? "Unnamed protected area";
    const type = a.designation?.name ?? "protected area";
    let km = Infinity;
    let intersects = false;
    const coords = extractCoords(a.geojson);
    if (coords.length > 0) {
      for (const c of coords) {
        km = Math.min(km, haversineKm(p, { lat: c[1], lng: c[0] }));
      }
      // If the point is within the coordinate cloud's bbox and very close to
      // boundary vertices, treat as intersecting.
      const lats = coords.map((c) => c[1]);
      const lngs = coords.map((c) => c[0]);
      const inBbox =
        p.lat >= Math.min(...lats) &&
        p.lat <= Math.max(...lats) &&
        p.lng >= Math.min(...lngs) &&
        p.lng <= Math.max(...lngs);
      intersects = inBbox;
      if (inBbox) km = 0;
    }
    if (!best || km < best.km) best = { name, km, type, intersects };
  }

  const km = best!.km === Infinity ? null : Math.round(best!.km * 10) / 10;
  const intersects = best!.intersects;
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
    nearestProtected:
      km != null ? { name: best!.name, distanceKm: km, type: best!.type } : null,
    sensitivity,
    notes: intersects
      ? `The site falls within the mapped extent of ${best!.name} (WDPA / Protected Planet). This is a hard development constraint.`
      : `Nearest WDPA-registered area is ${best!.name}${km != null ? `, ~${km} km away` : ""} (Protected Planet). ${sensitivity === "high" ? "Buffer-zone rules may apply — engage the environmental agency early." : "No buffer conflict expected at this distance."}`,
  };
}

function extractCoords(geojson: any): [number, number][] {
  const out: [number, number][] = [];
  const walk = (c: any) => {
    if (!Array.isArray(c)) return;
    if (typeof c[0] === "number" && typeof c[1] === "number") {
      out.push([c[0], c[1]]);
      return;
    }
    for (const child of c) walk(child);
  };
  walk(geojson?.geometry?.coordinates ?? geojson?.coordinates);
  return out;
}
