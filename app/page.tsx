import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import Footer from "@/components/Footer";
import Photo from "@/components/Photo";
import ScoreGauge from "@/components/ScoreGauge";
import { LockIcon } from "@/components/Locked";
import { PHOTOS } from "@/lib/photos";
import { fmtUsd, fmtZmw, priceZmw, REPORT_PRICE_USD } from "@/lib/currency";

export default function LandingPage() {
  return (
    <>
      <SiteNav overlay />
      <main>
        {/* ── Hero ───────────────────────────────────────────────────────── */}
        <section className="relative h-[92vh] min-h-[560px]">
          <div className="absolute inset-0">
            <Photo photo={PHOTOS.hero} priority className="h-full w-full" credit />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/55 to-ink-950/30" />
          <div className="absolute inset-0 flex items-center">
            <div className="mx-auto w-full max-w-7xl px-5">
              <div className="max-w-2xl">
                <p className="text-xs font-medium uppercase tracking-[0.3em] text-solar-300">
                  Solar site screening · Africa-first, works anywhere
                </p>
                <h1 className="mt-4 font-display text-4xl leading-[1.1] text-ink-50 md:text-6xl">
                  Know if a site is worth six months of your life —{" "}
                  <span className="text-solar-300">in sixty seconds.</span>
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-200 md:text-lg">
                  Click anywhere on the map. Get a scored, investment-grade feasibility
                  screen built on live NASA irradiance, real terrain, mapped grid
                  infrastructure and protected-area data — calibrated for African
                  development realities, not US assumptions.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link
                    href="/studio"
                    className="rounded-md bg-solar-500 px-7 py-3.5 text-base font-semibold text-ink-950 transition-colors hover:bg-solar-400"
                  >
                    Screen a Site — free preview
                  </Link>
                  <p className="text-sm text-ink-300">
                    Full report {fmtUsd(REPORT_PRICE_USD)} <span className="text-ink-400">(≈ {fmtZmw(priceZmw())})</span>
                    <span className="block text-xs text-ink-400">Pay per report. No subscription.</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── How it works ───────────────────────────────────────────────── */}
        <section className="mx-auto max-w-7xl px-5 py-20">
          <h2 className="font-display text-2xl text-ink-50 md:text-3xl">
            Selling a decision, not a dataset
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-300">
            Nobody pays for a slope percentage. You pay to know whether to spend the next six
            months — and your development budget — on this piece of land or the next one.
          </p>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                n: "01",
                title: "Pick any point or draw an area",
                body: "Real satellite imagery with 3D terrain. Search a place, paste coordinates, or draw your exact land boundary. Anywhere on Earth — if it's outside Africa, we say so and analyze it anyway.",
              },
              {
                n: "02",
                title: "Instant scored preview — free",
                body: "Suitability score 0–100 plus real headline numbers: solar resource, average slope, distance to mapped transmission. Live pipelines, honestly labeled where a source is estimated.",
              },
              {
                n: "03",
                title: "Buy the full report when it matters",
                body: "Eight technical sections, a fatal-flaw check with exact triggers, an indicative financial snapshot, PDF download, and an AI consultant grounded in your report's numbers.",
              },
            ].map((s) => (
              <div key={s.n} className="rounded-xl border border-ink-800 bg-ink-900 p-6">
                <p className="font-mono text-xs text-solar-400">{s.n}</p>
                <h3 className="mt-2 font-display text-lg text-ink-50">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-300">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Sample report teaser ───────────────────────────────────────── */}
        <section className="border-y border-ink-800 bg-ink-900/50 py-20">
          <div className="mx-auto max-w-7xl px-5">
            <div className="grid items-center gap-10 lg:grid-cols-2">
              <div>
                <h2 className="font-display text-2xl text-ink-50 md:text-3xl">
                  What {fmtUsd(REPORT_PRICE_USD)} actually buys
                </h2>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink-300">
                  A structured feasibility document you could forward to an investment
                  committee: executive verdict, fatal-flaw check, and section-by-section
                  technical detail. Every number labeled live or estimated — because
                  overstating precision loses exactly the professional buyers we want.
                </p>
                <ul className="mt-6 space-y-2.5 text-sm text-ink-200">
                  {[
                    "Solar resource — live NASA POWER climatology, monthly profile, yield range",
                    "Terrain & engineering — real DEM slope analysis, buildable area, cross-section",
                    "Grid & infrastructure — distance to mapped lines, substations, roads",
                    "Environmental — protected-area intersection check",
                    "Water, land & access, climate risk — proximity and classification checks",
                    "Financial snapshot — CAPEX, capacity factor, LCOE band, assumptions stated",
                  ].map((t, i) => (
                    <li key={i} className="flex gap-2.5">
                      <span className="mt-0.5 text-good">✓</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/studio"
                  className="mt-8 inline-block rounded-md bg-solar-500 px-6 py-3 text-sm font-semibold text-ink-950 hover:bg-solar-400"
                >
                  Try it on your site
                </Link>
              </div>

              {/* Mock teaser card — blurred like the real paywall */}
              <div className="rounded-xl border border-ink-800 bg-ink-900 p-6 shadow-2xl">
                <div className="flex items-center justify-between border-b border-ink-800 pb-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.25em] text-ink-400">Sample report</p>
                    <p className="font-display text-lg text-ink-50">Choma District, Zambia</p>
                    <p className="font-mono text-xs text-ink-400">-16.8123, 26.9541 · 120 ha · 50 MW</p>
                  </div>
                  <ScoreGauge score={78} size={92} label="Score" />
                </div>
                <div className="mt-4 rounded-md border border-good/40 bg-good/10 px-3 py-2 text-xs font-medium text-good">
                  ✓ No fatal flaws detected
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[
                    ["GHI", "5.8", "kWh/m²/d"],
                    ["Slope", "2.1", "%"],
                    ["Grid", "7.4", "km"],
                  ].map(([l, v, u]) => (
                    <div key={l} className="rounded-md border border-ink-700 bg-ink-850 py-2">
                      <p className="text-[9px] uppercase tracking-widest text-ink-400">{l}</p>
                      <p className="font-mono text-lg text-ink-50">{v}</p>
                      <p className="text-[9px] text-ink-400">{u}</p>
                    </div>
                  ))}
                </div>
                <div className="watermark relative mt-3 space-y-2">
                  <div className="locked-blur space-y-2">
                    <div className="h-16 rounded-md bg-ink-850" />
                    <div className="grid grid-cols-2 gap-2">
                      <div className="h-12 rounded-md bg-ink-850" />
                      <div className="h-12 rounded-md bg-ink-850" />
                    </div>
                    <div className="h-10 rounded-md bg-ink-850" />
                  </div>
                  <div className="absolute inset-0 grid place-items-center">
                    <span className="flex items-center gap-2 rounded-full border border-ink-600 bg-ink-950/85 px-3 py-1.5 text-xs text-ink-200">
                      <LockIcon /> 8 sections unlock with purchase
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Why Africa-first ───────────────────────────────────────────── */}
        <section className="mx-auto max-w-7xl px-5 py-20">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <Photo photo={PHOTOS.transmission} className="h-80 rounded-xl lg:h-[26rem]" />
            <div>
              <h2 className="font-display text-2xl text-ink-50 md:text-3xl">
                Calibrated for how projects actually die here
              </h2>
              <div className="mt-5 space-y-5 text-sm leading-relaxed text-ink-300">
                <p>
                  US-first screening tools weight what kills projects in Texas. In Lusaka,
                  Nairobi or Abuja, the binding constraint is usually the grid: distance to a
                  line that actually has capacity, a realistic interconnection story, road
                  access for EPC logistics. Our scoring weights grid distance the way an
                  African IPP's investment committee does.
                </p>
                <p>
                  Payment works the way one-off site checks are actually bought in emerging
                  markets: mobile money or card, per report, in local currency with a USD
                  equivalent. No $99/month subscription for a decision you need twice a year.
                </p>
                <p className="text-ink-200">
                  Every backend pipeline accepts any coordinate on Earth. Africa-first is a
                  calibration and go-to-market choice — never a bounding box.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Data honesty strip ─────────────────────────────────────────── */}
        <section className="border-y border-ink-800 bg-ink-900/50 py-14">
          <div className="mx-auto max-w-7xl px-5">
            <h2 className="font-display text-xl text-ink-50">Live where it counts, honest where it isn&apos;t</h2>
            <div className="mt-6 grid gap-4 text-xs leading-relaxed text-ink-300 md:grid-cols-4">
              {[
                ["NASA POWER", "Multi-year satellite irradiance & climate climatology, queried live per site."],
                ["OpenStreetMap", "Transmission lines, substations, roads, water and settlements via Overpass, distances computed to real geometry."],
                ["Copernicus DEM", "Elevation sampled on a grid over your site for slope, aspect and buildable area."],
                ["Protected Planet", "WDPA protected-area register (with OSM fallback), checked for intersection and buffer distance."],
              ].map(([name, body]) => (
                <div key={name} className="rounded-lg border border-ink-800 bg-ink-950/60 p-4">
                  <p className="font-mono text-[11px] text-solar-300">{name}</p>
                  <p className="mt-1.5">{body}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-ink-400">
              Anything we can&apos;t source live — soil classification, fine-grained flood modeling, the
              financial benchmarks — is labeled <span className="text-warn">estimated</span> right on the section. No silent blending.
            </p>
          </div>
        </section>

        {/* ── Final CTA ──────────────────────────────────────────────────── */}
        <section className="relative py-24">
          <div className="absolute inset-0">
            <Photo photo={PHOTOS.panels} className="h-full w-full" credit />
          </div>
          <div className="absolute inset-0 bg-ink-950/75" />
          <div className="relative mx-auto max-w-3xl px-5 text-center">
            <h2 className="font-display text-3xl text-ink-50 md:text-4xl">
              The next great solar site is already on the map.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-200">
              Free preview on any site, anywhere. Full investment-grade report for{" "}
              {fmtUsd(REPORT_PRICE_USD)} — yours permanently.
            </p>
            <Link
              href="/studio"
              className="mt-8 inline-block rounded-md bg-solar-500 px-8 py-3.5 text-base font-semibold text-ink-950 hover:bg-solar-400"
            >
              Open the Map Studio
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
