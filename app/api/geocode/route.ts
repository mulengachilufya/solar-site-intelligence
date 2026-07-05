import { NextRequest, NextResponse } from "next/server";

/**
 * Place search via Nominatim (OSM). Server-side proxy so we can set a proper
 * User-Agent per Nominatim's usage policy and cache results.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q) return NextResponse.json({ results: [] });

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q=${encodeURIComponent(q)}`;
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "SolarSiteIntelligence/1.0 (site screening tool)",
        "Accept-Language": "en",
      },
      next: { revalidate: 3600 },
    });
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    const json = (await res.json()) as any[];
    return NextResponse.json({
      results: json.map((r) => ({
        name: r.display_name as string,
        lat: Number(r.lat),
        lng: Number(r.lon),
        type: r.type as string,
      })),
    });
  } catch {
    return NextResponse.json({ results: [], error: "Search unavailable" }, { status: 502 });
  }
}
