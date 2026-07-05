# SolarSite Intelligence

Instant solar site feasibility screening — Africa-first, works anywhere on Earth.
Click a point (or draw your land boundary) on real satellite + 3D terrain, get a
scored preview free, and buy the full 8-section investment-grade report as a
**one-off purchase**. No subscription.

## The core loop

1. **Map Studio** (`/studio`) — search, drop a pin or draw a polygon on real
   satellite imagery with 3D terrain. Set target MW, technology, max slope.
2. **Analyze** — live pipelines run in parallel:
   - **NASA POWER** — solar irradiance + climate climatology (keyless)
   - **Open-Meteo elevation** (Copernicus DEM) — 49-point grid slope/aspect/buildable-area analysis (keyless)
   - **OpenStreetMap Overpass** — transmission lines, substations, roads, water, settlements, protected areas; distances computed to real geometry (keyless)
   - **Protected Planet / WDPA** — authoritative protected-area check when `PROTECTED_PLANET_TOKEN` is set (OSM fallback otherwise)
3. **Teaser preview** — suitability gauge + three real headline stats visible;
   everything else rendered but blurred/watermarked with lock icons.
4. **Checkout** (`/checkout/[id]`) — email + card/mobile-money, price in ZMW and
   USD. Flutterwave live flow when keys are set; clearly-labeled sandbox otherwise.
5. **Full report** (`/report/[id]`) — 8 sections, fatal-flaw panel, charts, PDF
   (print pipeline), and the **AI Site Consultant** grounded in the report JSON.
6. **Account** (`/account`) — purchase history, drafts, recent analyses.
   Supabase magic-link accounts when configured; localStorage demo mode otherwise.

Every section carries a `source: live | estimated` badge — no silent blending of
real and benchmark data.

## Running it

```bash
npm install
npm run dev
```

**Zero keys required** for the full demo loop: free Esri World Imagery + AWS
terrain tiles, keyless NASA/OSM/Open-Meteo pipelines, localStorage persistence,
sandbox checkout. Copy `.env.example` to `.env.local` and fill keys to upgrade
subsystems one at a time (Mapbox tiles, Supabase accounts, Anthropic chat,
WDPA, Flutterwave, Unsplash API).

## Deploying (Netlify + Supabase)

- `netlify.toml` is included (Next.js runtime plugin, Node 20). Connect the repo
  in Netlify, set env vars from `.env.example`.
- Create a Supabase project, run `supabase/migrations/0001_init.sql` (enables
  PostGIS, creates `reports`, `purchases`, curated grid-layer tables, RLS).
  Enable the Email (magic link) auth provider.
- Set `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Netlify.

## Architecture notes

- `lib/analyze.ts` — orchestrator; every pipeline has a timeout and an honest
  `estimated` fallback so a slow upstream never breaks or silently fakes a report.
- `lib/scoring.ts` — weighted scoring calibrated for African development
  realities (grid distance weighted heavier than US-first tools) + fatal-flaw
  rules (protected-area intersection, resource floor, slope, buildable area,
  60 km grid ceiling).
- `lib/financial.ts` — directional CAPEX/CF/LCOE from stated public benchmarks
  (IRENA/Lazard ranges, 8–14% WACC). Labeled as directional on the section itself.
- Curated national grid data can be loaded into the PostGIS tables
  (`curated_grid_lines`, `curated_substations`) and preferred over OSM per
  country — a config change, not a rewrite.
- Marketing photography is real, credited Unsplash imagery (live API when
  `UNSPLASH_ACCESS_KEY` is set, curated hotlink set otherwise) — never presented
  as the user's site. Site imagery under the analysis is real satellite/terrain
  tiles.

## Honest limitations (by design, stated in-product)

- Flood risk is a proximity + relative-elevation proxy, not hydraulic modeling.
- Soil/geotechnical classification is not included yet (labeled).
- OSM grid coverage in rural Africa is incomplete — reports say so and direct
  users to verify with the utility.
- The financial snapshot is a screening aid, never a bankable model.
