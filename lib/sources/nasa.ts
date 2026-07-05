import type { ClimateSection, MonthlyValue, SolarSection, Technology } from "../types";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface PowerClimatology {
  ghiMonthly: MonthlyValue[];
  dniAnnual: number;
  ghiAnnual: number;
  tempMonthly: MonthlyValue[];
  tempMeanC: number;
  tempMaxC: number;
  tempMinC: number;
  rainfallMonthly: MonthlyValue[];
  rainfallAnnualMm: number;
  windMeanMs: number;
}

/**
 * NASA POWER climatology (live, keyless). Multi-year monthly means for solar
 * irradiance, temperature, precipitation and wind at the requested point.
 * Docs: https://power.larc.nasa.gov/docs/services/api/temporal/climatology/
 */
export async function fetchPowerClimatology(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<PowerClimatology> {
  const params = [
    "ALLSKY_SFC_SW_DWN", // GHI kWh/m²/day
    "ALLSKY_SFC_SW_DNI", // DNI kWh/m²/day
    "T2M",
    "T2M_MAX",
    "T2M_MIN",
    "PRECTOTCORR", // mm/day
    "WS2M",
  ].join(",");
  const url = `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=${params}&community=RE&longitude=${lng}&latitude=${lat}&format=JSON`;
  const res = await fetch(url, { signal, next: { revalidate: 86400 } });
  if (!res.ok) throw new Error(`NASA POWER ${res.status}`);
  const json = await res.json();
  const p = json?.properties?.parameter;
  if (!p?.ALLSKY_SFC_SW_DWN) throw new Error("NASA POWER: missing parameters");

  const monthly = (key: string): MonthlyValue[] =>
    MONTHS.map((m, i) => ({
      month: MONTH_LABELS[i],
      value: Number(p[key]?.[m] ?? 0),
    }));

  const ann = (key: string) => Number(p[key]?.ANN ?? 0);

  const ghiMonthly = monthly("ALLSKY_SFC_SW_DWN");
  const rainMonthlyPerDay = monthly("PRECTOTCORR");
  const daysInMonth = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const rainfallMonthly = rainMonthlyPerDay.map((r, i) => ({
    month: r.month,
    value: Math.round(r.value * daysInMonth[i]),
  }));

  return {
    ghiMonthly,
    ghiAnnual: ann("ALLSKY_SFC_SW_DWN"),
    dniAnnual: ann("ALLSKY_SFC_SW_DNI"),
    tempMonthly: monthly("T2M"),
    tempMeanC: ann("T2M"),
    tempMaxC: ann("T2M_MAX"),
    tempMinC: ann("T2M_MIN"),
    rainfallMonthly,
    rainfallAnnualMm: rainfallMonthly.reduce((s, m) => s + m.value, 0),
    windMeanMs: ann("WS2M"),
  };
}

export function buildSolarSection(
  c: PowerClimatology,
  targetMw: number,
  technology: Technology
): SolarSection {
  const values = c.ghiMonthly.map((m) => m.value);
  const mean = values.reduce((s, v) => s + v, 0) / 12;
  const variation = mean > 0 ? ((Math.max(...values) - Math.min(...values)) / mean) * 100 : 0;

  // Specific yield model: GHI × 365 × performance ratio, with a tracker gain.
  // PR 0.78 fixed / 0.80 tracker (soiling & heat losses typical of the region),
  // tracker capture gain ~18% on GHI-dominant sites.
  const pr = technology === "tracker" ? 0.8 : 0.78;
  const trackerGain = technology === "tracker" ? 1.18 : 1.0;
  const specificYield = c.ghiAnnual * 365 * pr * trackerGain;

  const annualGwh = (specificYield * targetMw * 1000) / 1e6;

  return {
    source: "live",
    ghiAnnual: round2(c.ghiAnnual),
    dniAnnual: round2(c.dniAnnual),
    peakSunHours: round2(c.ghiAnnual), // kWh/m²/day ≈ peak sun hours
    ghiMonthly: c.ghiMonthly.map((m) => ({ ...m, value: round2(m.value) })),
    seasonalVariationPct: Math.round(variation),
    specificYield: Math.round(specificYield),
    annualYieldGwhLow: round1(annualGwh * 0.93),
    annualYieldGwhHigh: round1(annualGwh * 1.05),
  };
}

export function buildClimateSection(c: PowerClimatology): ClimateSection {
  const riskFlags: string[] = [];
  if (c.tempMaxC >= 38) riskFlags.push("Extreme heat: module derating and inverter thermal management required");
  if (c.rainfallAnnualMm < 350) riskFlags.push("Arid dust loading: expect elevated soiling losses; budget for cleaning cycles");
  if (c.rainfallAnnualMm > 1400) riskFlags.push("High rainfall: drainage design and wet-season construction windows matter");
  if (c.windMeanMs > 6) riskFlags.push("Elevated mean wind speed: verify tracker stow strategy and structure loading");

  return {
    source: "live",
    tempMeanC: round1(c.tempMeanC),
    tempMaxC: round1(c.tempMaxC),
    tempMinC: round1(c.tempMinC),
    rainfallAnnualMm: Math.round(c.rainfallAnnualMm),
    rainfallMonthly: c.rainfallMonthly,
    tempMonthly: c.tempMonthly.map((m) => ({ ...m, value: round1(m.value) })),
    riskFlags,
  };
}

const round1 = (v: number) => Math.round(v * 10) / 10;
const round2 = (v: number) => Math.round(v * 100) / 100;
