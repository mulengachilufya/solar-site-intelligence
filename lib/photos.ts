/**
 * Marketing photography. Every image is real, commercially-licensed
 * photography served from Unsplash's CDN (hotlinking is the documented usage
 * model). When UNSPLASH_ACCESS_KEY is set, /api/photos refreshes this set
 * from the live API using the same curated search terms.
 *
 * These images are brand/mood only — never presented as the user's site.
 */

export interface CuratedPhoto {
  id: string;
  /** Base Unsplash CDN URL without size params. */
  base: string;
  alt: string;
  credit: string;
  creditUrl: string;
}

export const PHOTOS: Record<string, CuratedPhoto> = {
  hero: {
    id: "hero",
    base: "https://images.unsplash.com/photo-1509391366360-2e959784a276",
    alt: "Utility-scale solar array under a warm evening sky",
    credit: "Andreas Gücklhorn",
    creditUrl: "https://unsplash.com/@draufsicht",
  },
  aerial: {
    id: "aerial",
    base: "https://images.unsplash.com/photo-1466611653911-95081537e5b7",
    alt: "Aerial view of a solar farm in open landscape",
    credit: "Karsten Würth",
    creditUrl: "https://unsplash.com/@karsten_wuerth",
  },
  transmission: {
    id: "transmission",
    base: "https://images.unsplash.com/photo-1473341304170-971dccb5ac1e",
    alt: "Transmission infrastructure crossing a rural landscape at dusk",
    credit: "Matthew Henry",
    creditUrl: "https://unsplash.com/@matthewhenry",
  },
  construction: {
    id: "construction",
    base: "https://images.unsplash.com/photo-1497440001374-f26997328c1b",
    alt: "Workers installing solar panels on a utility-scale site",
    credit: "Sungrow EMEA",
    creditUrl: "https://unsplash.com/@sungrowemea",
  },
  panels: {
    id: "panels",
    base: "https://images.unsplash.com/photo-1508514177221-188b1cf16e9d",
    alt: "Rows of photovoltaic panels in golden-hour light",
    credit: "Zbynek Burival",
    creditUrl: "https://unsplash.com/@zburival",
  },
  landscape: {
    id: "landscape",
    base: "https://images.unsplash.com/photo-1504198453319-5ce911bafcde",
    alt: "Wide open savanna landscape under a clear sky",
    credit: "Sergey Pesterev",
    creditUrl: "https://unsplash.com/@sickle",
  },
};

/** Responsive srcset for an Unsplash CDN image (WebP, quality-tuned). */
export function unsplashSrcSet(base: string): {
  src: string;
  srcSet: string;
  sizes: string;
} {
  const widths = [640, 1080, 1920, 2560, 3840];
  const url = (w: number) => `${base}?auto=format&fit=crop&w=${w}&q=${w > 2000 ? 70 : 78}`;
  return {
    src: url(1920),
    srcSet: widths.map((w) => `${url(w)} ${w}w`).join(", "),
    sizes: "100vw",
  };
}
