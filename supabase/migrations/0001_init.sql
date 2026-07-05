-- SolarSite Intelligence — initial schema
-- Postgres + PostGIS on Supabase. Apply with `supabase db push` or the SQL editor.

create extension if not exists postgis;

-- ── Reports ──────────────────────────────────────────────────────────────────
-- Full report JSON is stored as payload; lat/lng + geom for spatial queries
-- (e.g. "my sites within 50 km of this line") and future curated-layer joins.
create table if not exists public.reports (
  id text primary key,
  user_id uuid references auth.users (id) on delete cascade,
  payload jsonb not null,
  score int not null,
  verdict text not null,
  lat double precision not null,
  lng double precision not null,
  geom geometry (point, 4326) generated always as (st_setsrid(st_makepoint(lng, lat), 4326)) stored,
  created_at timestamptz not null default now()
);

create index if not exists reports_user_idx on public.reports (user_id);
create index if not exists reports_geom_idx on public.reports using gist (geom);

-- ── Purchases ────────────────────────────────────────────────────────────────
create table if not exists public.purchases (
  report_id text primary key references public.reports (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  email text not null,
  amount_usd numeric (10, 2) not null,
  amount_zmw numeric (12, 2) not null,
  method text not null,
  reference text not null,
  mode text not null check (mode in ('sandbox', 'live')),
  purchased_at timestamptz not null default now()
);

create index if not exists purchases_user_idx on public.purchases (user_id);

-- ── Curated spatial layers (Tier 2: manually sourced African grid data etc.) ─
-- Populate with national utility shapefiles as they are sourced; the analysis
-- pipeline can then prefer these over OSM where coverage is better.
create table if not exists public.curated_grid_lines (
  id bigserial primary key,
  country_code text not null,
  name text,
  voltage_kv int,
  source text not null, -- provenance: e.g. 'ZESCO published map 2024'
  geom geometry (linestring, 4326) not null
);

create index if not exists curated_grid_geom_idx on public.curated_grid_lines using gist (geom);

create table if not exists public.curated_substations (
  id bigserial primary key,
  country_code text not null,
  name text,
  voltage_kv int,
  source text not null,
  geom geometry (point, 4326) not null
);

create index if not exists curated_substations_geom_idx on public.curated_substations using gist (geom);

-- ── Row-level security ───────────────────────────────────────────────────────
alter table public.reports enable row level security;
alter table public.purchases enable row level security;

create policy "own reports" on public.reports
  for all using (auth.uid () = user_id) with check (auth.uid () = user_id);

create policy "own purchases" on public.purchases
  for all using (auth.uid () = user_id) with check (auth.uid () = user_id);

-- Curated layers are public read-only reference data.
alter table public.curated_grid_lines enable row level security;
alter table public.curated_substations enable row level security;

create policy "public read grid" on public.curated_grid_lines for select using (true);
create policy "public read subs" on public.curated_substations for select using (true);
