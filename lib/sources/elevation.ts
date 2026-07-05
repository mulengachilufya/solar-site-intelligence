import { sampleGrid } from "../geo";
import type { LatLng, TerrainSection } from "../types";

/**
 * Terrain analysis from the Open-Meteo elevation API (live, keyless,
 * Copernicus DEM GLO-90 under the hood). We sample a grid over the site and
 * a W→E profile line, then derive slope, aspect and buildable-area stats.
 */
export async function buildTerrainSection(
  center: LatLng,
  areaHa: number,
  maxSlopePct: number,
  signal?: AbortSignal
): Promise<TerrainSection> {
  // Site radius from area (circle-equivalent), floor 400 m for point picks.
  const radiusKm = Math.max(0.4, Math.sqrt((areaHa * 10000) / Math.PI) / 1000);

  const N = 7; // 7×7 grid = 49 samples
  const grid = sampleGrid(center, radiusKm, N);
  const profileN = 25;
  const profile: LatLng[] = Array.from({ length: profileN }, (_, i) => ({
    lat: center.lat,
    lng:
      center.lng -
      radiusKm / (111.32 * Math.cos((center.lat * Math.PI) / 180)) +
      ((2 * radiusKm) / (111.32 * Math.cos((center.lat * Math.PI) / 180)) * i) /
        (profileN - 1),
  }));

  const all = [...grid, ...profile];
  const url = `https://api.open-meteo.com/v1/elevation?latitude=${all
    .map((p) => p.lat.toFixed(5))
    .join(",")}&longitude=${all.map((p) => p.lng.toFixed(5)).join(",")}`;
  const res = await fetch(url, { signal, next: { revalidate: 86400 } });
  if (!res.ok) throw new Error(`Open-Meteo elevation ${res.status}`);
  const json = await res.json();
  const elev: number[] = json.elevation;
  if (!Array.isArray(elev) || elev.length !== all.length) {
    throw new Error("Open-Meteo elevation: bad response");
  }

  const gridElev = elev.slice(0, grid.length);
  const profElev = elev.slice(grid.length);

  // Cell-to-cell slope across the grid.
  const cellKm = (2 * radiusKm) / (N - 1);
  const cellM = cellKm * 1000;
  const slopes: number[] = [];
  const at = (i: number, j: number) => gridElev[i * N + j];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      if (j + 1 < N) slopes.push(Math.abs(at(i, j + 1) - at(i, j)) / cellM);
      if (i + 1 < N) slopes.push(Math.abs(at(i + 1, j) - at(i, j)) / cellM);
    }
  }
  const slopePct = slopes.map((s) => s * 100);
  const slopeAvg = slopePct.reduce((s, v) => s + v, 0) / slopePct.length;
  const slopeMax = Math.max(...slopePct);

  // Buildable fraction: share of cells whose local max slope is within limit.
  let buildableCells = 0;
  let totalCells = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const local: number[] = [];
      if (j + 1 < N) local.push((Math.abs(at(i, j + 1) - at(i, j)) / cellM) * 100);
      if (i + 1 < N) local.push((Math.abs(at(i + 1, j) - at(i, j)) / cellM) * 100);
      if (j > 0) local.push((Math.abs(at(i, j - 1) - at(i, j)) / cellM) * 100);
      if (i > 0) local.push((Math.abs(at(i - 1, j) - at(i, j)) / cellM) * 100);
      totalCells++;
      if (Math.max(...local) <= maxSlopePct) buildableCells++;
    }
  }
  const buildablePct = (buildableCells / totalCells) * 100;

  // Aspect: dominant downhill direction from the grid gradient.
  // Row 0 is the southern edge, column 0 the western edge.
  const southMinusNorth = avg(gridElev.slice(0, N)) - avg(gridElev.slice(N * (N - 1)));
  const eastMinusWest = avgCol(gridElev, N, N - 1) - avgCol(gridElev, N, 0);
  const aspect = describeAspect(southMinusNorth, eastMinusWest, slopeAvg);

  const elevationMin = Math.min(...gridElev);
  const elevationMax = Math.max(...gridElev);

  return {
    source: "live",
    elevationMean: Math.round(avg(gridElev)),
    elevationMin: Math.round(elevationMin),
    elevationMax: Math.round(elevationMax),
    slopeAvgPct: Math.round(slopeAvg * 10) / 10,
    slopeMaxPct: Math.round(slopeMax * 10) / 10,
    aspect,
    buildableAreaPct: Math.round(buildablePct),
    buildableAreaHa: Math.round(areaHa * (buildablePct / 100)),
    cutFillFlag: slopeAvg < 3 ? "minimal" : slopeAvg < 7 ? "moderate" : "significant",
    profile: profElev.map((e, i) => ({
      distanceKm: Math.round(((2 * radiusKm * i) / (profileN - 1)) * 100) / 100,
      elevation: Math.round(e),
    })),
  };
}

const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

function avgCol(grid: number[], n: number, col: number): number {
  const vals: number[] = [];
  for (let i = 0; i < n; i++) vals.push(grid[i * n + col]);
  return avg(vals);
}

function describeAspect(
  southMinusNorth: number,
  eastMinusWest: number,
  slopeAvg: number
): string {
  if (slopeAvg < 1.5) return "Mostly flat";
  // A slope "faces" its downhill direction: if the southern edge is higher,
  // the terrain drops toward the north → north-facing.
  const ns = southMinusNorth > 0 ? "North" : "South";
  const ew = eastMinusWest > 0 ? "West" : "East";
  const domNs = Math.abs(southMinusNorth) > Math.abs(eastMinusWest);
  const primary = domNs ? ns : ew;
  const magnitude = Math.max(Math.abs(southMinusNorth), Math.abs(eastMinusWest));
  if (magnitude < 3) return "Gently undulating, no dominant aspect";
  return `${primary}-facing tendency`;
}
