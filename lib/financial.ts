import type { FinancialSection, Technology } from "./types";

/**
 * Directional financial snapshot from public benchmark assumptions.
 * Deliberately labeled `estimated` everywhere — this is a screening aid,
 * not a bankable model. Benchmarks: IRENA Renewable Power Generation Costs
 * (utility-scale PV, Africa ranges) and Lazard LCOE, rounded conservatively.
 */
export function buildFinancialSnapshot(
  targetMw: number,
  specificYield: number, // kWh/kWp/yr
  technology: Technology
): FinancialSection {
  // Utility-scale PV in African markets: wider band than US/EU due to
  // logistics, financing cost, and grid works.
  const capexLow = technology === "tracker" ? 720_000 : 650_000;
  const capexHigh = technology === "tracker" ? 1_050_000 : 950_000;

  // Capacity factor from specific yield (AC-side, incl. losses already).
  const capacityFactor = (specificYield / 8760) * 100;

  // Simple LCOE = (CAPEX × CRF + fixed O&M) / annual energy.
  // WACC band 8–14% (emerging-market financing), 25-year life.
  const crf = (wacc: number) => {
    const n = 25;
    return (wacc * Math.pow(1 + wacc, n)) / (Math.pow(1 + wacc, n) - 1);
  };
  const omPerMwYr = 12_000; // fixed O&M USD/MW/yr
  const energyPerMwYr = specificYield * 1000; // kWh per MW per year

  const lcoe = (capexPerMw: number, wacc: number) =>
    ((capexPerMw * crf(wacc) + omPerMwYr) / energyPerMwYr) * 1000; // USD/MWh

  const lcoeLow = lcoe(capexLow, 0.08);
  const lcoeHigh = lcoe(capexHigh, 0.14);

  return {
    source: "estimated",
    capexPerMwLowUsd: capexLow,
    capexPerMwHighUsd: capexHigh,
    capexTotalLowUsd: capexLow * targetMw,
    capexTotalHighUsd: capexHigh * targetMw,
    capacityFactorPct: Math.round(capacityFactor * 10) / 10,
    lcoeLowUsdMwh: Math.round(lcoeLow),
    lcoeHighUsdMwh: Math.round(lcoeHigh),
    assumptions: [
      `CAPEX benchmark: USD ${(capexLow / 1000).toFixed(0)}k–${(capexHigh / 1000).toFixed(0)}k per MW (${technology === "tracker" ? "single-axis tracker" : "fixed tilt"}, utility scale, African market range incl. BoS and grid works)`,
      "25-year project life, WACC band 8–14% reflecting emerging-market financing",
      "Fixed O&M USD 12k per MW per year",
      `Capacity factor derived from modeled specific yield of ${Math.round(specificYield)} kWh/kWp/yr`,
      "Excludes land acquisition, deep interconnection works, currency and PPA risk",
    ],
  };
}
