// ── Core domain types ───────────────────────────────────────────────────────
// Every data-bearing section carries a `source` marker so the UI can honestly
// label what is live pipeline output versus benchmark/simulated estimate.

export type DataSource = "live" | "estimated";

export interface LatLng {
  lat: number;
  lng: number;
}

export type Technology = "fixed" | "tracker";

export interface SiteSelection {
  /** Centroid used for point queries. */
  point: LatLng;
  /** Optional drawn polygon (ring of vertices, not closed). */
  polygon?: LatLng[];
  /** Approximate area in hectares (from polygon, or default buffer). */
  areaHa: number;
  targetMw: number;
  technology: Technology;
  maxSlopePct: number;
  placeName?: string;
  countryCode?: string;
  inAfrica: boolean;
}

export interface MonthlyValue {
  month: string; // "Jan" .. "Dec"
  value: number;
}

export interface SolarSection {
  source: DataSource;
  ghiAnnual: number; // kWh/m²/day annual mean
  dniAnnual: number;
  peakSunHours: number;
  ghiMonthly: MonthlyValue[];
  seasonalVariationPct: number; // (max-min)/mean
  specificYield: number; // kWh/kWp/yr
  annualYieldGwhLow: number; // for target MW
  annualYieldGwhHigh: number;
}

export interface TerrainSection {
  source: DataSource;
  elevationMean: number;
  elevationMin: number;
  elevationMax: number;
  slopeAvgPct: number;
  slopeMaxPct: number;
  aspect: string; // e.g. "South-facing", "Mostly flat"
  buildableAreaPct: number; // after excluding > user slope threshold
  buildableAreaHa: number;
  cutFillFlag: "minimal" | "moderate" | "significant";
  profile: { distanceKm: number; elevation: number }[]; // W→E cross-section
}

export interface NearFeature {
  name: string;
  distanceKm: number;
  type: string;
}

export interface GridSection {
  source: DataSource;
  nearestLineKm: number | null;
  nearestLineVoltage: string | null;
  nearestSubstationKm: number | null;
  nearestSubstationName: string | null;
  nearestRoadKm: number | null;
  nearestRoadType: string | null;
  interconnectionRating: "near" | "moderate" | "far" | "unknown";
}

export interface EnvironmentSection {
  source: DataSource;
  intersectsProtected: boolean;
  nearestProtected: NearFeature | null;
  sensitivity: "low" | "moderate" | "high";
  notes: string;
}

export interface WaterSection {
  source: DataSource;
  nearestWaterKm: number | null;
  nearestWaterName: string | null;
  nearestWaterType: string | null;
  floodProxy: "low" | "moderate" | "elevated";
  floodNote: string;
}

export interface LandSection {
  source: DataSource;
  nearestSettlement: NearFeature | null;
  roadAccess: "good" | "moderate" | "poor";
  landHint: string;
}

export interface ClimateSection {
  source: DataSource;
  tempMeanC: number;
  tempMaxC: number;
  tempMinC: number;
  rainfallAnnualMm: number;
  rainfallMonthly: MonthlyValue[];
  tempMonthly: MonthlyValue[];
  riskFlags: string[];
}

export interface FinancialSection {
  source: DataSource; // always "estimated" — directional benchmarks
  capexPerMwLowUsd: number;
  capexPerMwHighUsd: number;
  capexTotalLowUsd: number;
  capexTotalHighUsd: number;
  capacityFactorPct: number;
  lcoeLowUsdMwh: number;
  lcoeHighUsdMwh: number;
  assumptions: string[];
}

export interface FatalFlaw {
  code: string;
  title: string;
  detail: string;
}

export type Verdict =
  | "Highly Recommended"
  | "Recommended with Conditions"
  | "Not Recommended";

export interface ScoreBreakdown {
  key: string;
  label: string;
  score: number; // 0-100 within component
  weight: number; // fraction of total
}

export interface Report {
  id: string;
  createdAt: string;
  site: SiteSelection;
  score: number; // 0-100
  verdict: Verdict;
  summaryProse: string;
  fatalFlaws: FatalFlaw[];
  breakdown: ScoreBreakdown[];
  solar: SolarSection;
  terrain: TerrainSection;
  grid: GridSection;
  environment: EnvironmentSection;
  water: WaterSection;
  land: LandSection;
  climate: ClimateSection;
  financial: FinancialSection;
}

export interface Purchase {
  reportId: string;
  email: string;
  amountUsd: number;
  amountZmw: number;
  method: string;
  reference: string;
  purchasedAt: string;
  mode: "sandbox" | "live";
}
