import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-ink-800 bg-ink-950">
      <div className="mx-auto max-w-7xl px-5 py-10 text-sm text-ink-400">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-md">
            <p className="font-display text-base text-ink-200">
              SolarSite Intelligence
            </p>
            <p className="mt-2 leading-relaxed">
              Instant solar site screening for Africa — built on live NASA POWER
              irradiance, OpenStreetMap infrastructure, Copernicus terrain and
              protected-area data. Screening reports are decision aids, not a
              substitute for licensed engineering or environmental due diligence.
            </p>
          </div>
          <div className="flex gap-12">
            <div className="space-y-2">
              <p className="font-medium text-ink-200">Product</p>
              <Link className="block hover:text-ink-200" href="/studio">Map Studio</Link>
              <Link className="block hover:text-ink-200" href="/account">Account</Link>
            </div>
            <div className="space-y-2">
              <p className="font-medium text-ink-200">Data sources</p>
              <p>NASA POWER · OpenStreetMap</p>
              <p>Copernicus DEM · Protected Planet</p>
            </div>
          </div>
        </div>
        <p className="mt-8 text-xs text-ink-500">
          © {new Date().getFullYear()} SolarSite Intelligence · Lusaka, Zambia ·
          Photography via Unsplash (credited per image)
        </p>
      </div>
    </footer>
  );
}
