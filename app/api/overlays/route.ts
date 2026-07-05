import { NextRequest, NextResponse } from "next/server";
import { fetchOsmContext } from "@/lib/sources/overpass";

export const maxDuration = 45;

/**
 * Live OSM overlays (GeoJSON) for the Map Studio layer toggles: transmission
 * lines & substations, water bodies, and protected areas around a point.
 */
export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json({ error: "lat and lng required" }, { status: 400 });
  }

  try {
    const els = await fetchOsmContext({ lat, lng });
    const toFeature = (el: any): GeoJSON.Feature | null => {
      if (el.geometry?.length > 1) {
        return {
          type: "Feature",
          properties: { name: el.tags?.name ?? null, ...pickTags(el.tags) },
          geometry: {
            type: "LineString",
            coordinates: el.geometry.map((g: any) => [g.lon, g.lat]),
          },
        };
      }
      const c = el.center ?? (el.lat != null ? { lat: el.lat, lon: el.lon } : null);
      if (!c) return null;
      return {
        type: "Feature",
        properties: { name: el.tags?.name ?? null, ...pickTags(el.tags) },
        geometry: { type: "Point", coordinates: [c.lon, c.lat] },
      };
    };

    const fc = (filter: (el: any) => boolean): GeoJSON.FeatureCollection => ({
      type: "FeatureCollection",
      features: els.filter(filter).map(toFeature).filter(Boolean) as GeoJSON.Feature[],
    });

    return NextResponse.json({
      power: fc((el) => Boolean(el.tags?.power)),
      water: fc((el) =>
        Boolean(el.tags?.waterway || el.tags?.natural === "water" || el.tags?.natural === "wetland")
      ),
      protected: fc((el) =>
        Boolean(el.tags?.boundary === "protected_area" || el.tags?.leisure === "nature_reserve")
      ),
    });
  } catch {
    return NextResponse.json({ error: "Overlay data unavailable" }, { status: 502 });
  }
}

function pickTags(tags: Record<string, string> | undefined) {
  if (!tags) return {};
  const keep = ["power", "voltage", "waterway", "natural", "boundary", "highway", "place"];
  const out: Record<string, string> = {};
  for (const k of keep) if (tags[k]) out[k] = tags[k];
  return out;
}
