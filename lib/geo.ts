import type { LatLng } from "./types";

const R_EARTH_KM = 6371;

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH_KM * Math.asin(Math.sqrt(h));
}

/** Minimum distance from point to a polyline (array of vertices). */
export function distanceToLineKm(p: LatLng, line: LatLng[]): number {
  let min = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    min = Math.min(min, distanceToSegmentKm(p, line[i], line[i + 1]));
  }
  if (line.length === 1) min = haversineKm(p, line[0]);
  return min;
}

/** Approximate point-to-segment distance using local equirectangular projection. */
export function distanceToSegmentKm(p: LatLng, a: LatLng, b: LatLng): number {
  const cosLat = Math.cos((p.lat * Math.PI) / 180);
  const toXY = (q: LatLng) => ({
    x: q.lng * cosLat * 111.32,
    y: q.lat * 110.57,
  });
  const P = toXY(p);
  const A = toXY(a);
  const B = toXY(b);
  const abx = B.x - A.x;
  const aby = B.y - A.y;
  const len2 = abx * abx + aby * aby;
  let t = len2 === 0 ? 0 : ((P.x - A.x) * abx + (P.y - A.y) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  const dx = P.x - (A.x + t * abx);
  const dy = P.y - (A.y + t * aby);
  return Math.sqrt(dx * dx + dy * dy);
}

/** Shoelace area of a lat/lng ring in hectares (equirectangular approx). */
export function polygonAreaHa(ring: LatLng[]): number {
  if (ring.length < 3) return 0;
  const lat0 = ring.reduce((s, p) => s + p.lat, 0) / ring.length;
  const cosLat = Math.cos((lat0 * Math.PI) / 180);
  const pts = ring.map((p) => ({
    x: p.lng * cosLat * 111320,
    y: p.lat * 110570,
  }));
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(area / 2) / 10000;
}

export function polygonCentroid(ring: LatLng[]): LatLng {
  const lat = ring.reduce((s, p) => s + p.lat, 0) / ring.length;
  const lng = ring.reduce((s, p) => s + p.lng, 0) / ring.length;
  return { lat, lng };
}

/** Point-in-polygon (ray casting) for lat/lng rings. */
export function pointInPolygon(p: LatLng, ring: LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].lng;
    const yi = ring[i].lat;
    const xj = ring[j].lng;
    const yj = ring[j].lat;
    const intersect =
      yi > p.lat !== yj > p.lat &&
      p.lng < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Rough continental Africa test (marketing/currency defaults only — analysis
 * itself never gates on this). Generous polygon covering the mainland,
 * Madagascar, and near-shore islands.
 */
const AFRICA_RING: LatLng[] = [
  { lat: 37.5, lng: -10.0 },
  { lat: 37.5, lng: 12.0 },
  { lat: 33.0, lng: 33.0 },
  { lat: 30.0, lng: 35.2 },
  { lat: 12.0, lng: 44.5 },
  { lat: 11.5, lng: 52.0 },
  { lat: -12.0, lng: 52.0 },
  { lat: -27.0, lng: 50.0 },
  { lat: -37.0, lng: 27.0 },
  { lat: -36.0, lng: 15.0 },
  { lat: -10.0, lng: 5.0 },
  { lat: 5.0, lng: -10.0 },
  { lat: 15.0, lng: -20.0 },
  { lat: 28.0, lng: -18.0 },
];

export function isInAfrica(p: LatLng): boolean {
  return pointInPolygon(p, AFRICA_RING);
}

/** Grid of sample points covering the site (for elevation/slope sampling). */
export function sampleGrid(center: LatLng, radiusKm: number, n: number): LatLng[] {
  const pts: LatLng[] = [];
  const dLat = radiusKm / 110.57;
  const dLng = radiusKm / (111.32 * Math.cos((center.lat * Math.PI) / 180));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      pts.push({
        lat: center.lat - dLat + (2 * dLat * i) / (n - 1),
        lng: center.lng - dLng + (2 * dLng * j) / (n - 1),
      });
    }
  }
  return pts;
}
