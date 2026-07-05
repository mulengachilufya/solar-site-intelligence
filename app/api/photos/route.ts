import { NextRequest, NextResponse } from "next/server";
import { PHOTOS } from "@/lib/photos";

/**
 * Live Unsplash photography for marketing surfaces. With UNSPLASH_ACCESS_KEY
 * set, pulls fresh imagery for curated search terms; otherwise returns the
 * hand-curated hotlink set from lib/photos.ts (same license, same CDN).
 */
const SEARCH_TERMS: Record<string, string> = {
  hero: "solar farm aerial",
  aerial: "utility scale solar construction",
  transmission: "transmission towers landscape",
  construction: "solar panels installation workers",
  panels: "solar panels golden hour",
  landscape: "african savanna landscape",
};

export async function GET(req: NextRequest) {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) {
    return NextResponse.json({ source: "curated", photos: PHOTOS });
  }

  try {
    const entries = await Promise.all(
      Object.entries(SEARCH_TERMS).map(async ([slot, term]) => {
        const res = await fetch(
          `https://api.unsplash.com/search/photos?query=${encodeURIComponent(term)}&orientation=landscape&content_filter=high&per_page=1`,
          {
            headers: { Authorization: `Client-ID ${key}` },
            next: { revalidate: 86400 },
          }
        );
        if (!res.ok) throw new Error(`Unsplash ${res.status}`);
        const json = await res.json();
        const photo = json?.results?.[0];
        if (!photo) return [slot, PHOTOS[slot]] as const;
        return [
          slot,
          {
            id: slot,
            base: (photo.urls.raw as string).split("?")[0],
            alt: photo.alt_description ?? term,
            credit: photo.user?.name ?? "Unsplash",
            creditUrl: photo.user?.links?.html ?? "https://unsplash.com",
          },
        ] as const;
      })
    );
    return NextResponse.json({
      source: "unsplash-api",
      photos: Object.fromEntries(entries),
    });
  } catch {
    return NextResponse.json({ source: "curated", photos: PHOTOS });
  }
}
