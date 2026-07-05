"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SiteNav({ overlay = false }: { overlay?: boolean }) {
  const pathname = usePathname();
  const links = [
    { href: "/studio", label: "Map Studio" },
    { href: "/account", label: "Account" },
  ];

  return (
    <header
      className={
        overlay
          ? "absolute inset-x-0 top-0 z-40 bg-gradient-to-b from-ink-950/80 to-transparent"
          : "sticky top-0 z-40 border-b border-ink-800 bg-ink-950/90 backdrop-blur"
      }
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-solar-500/15 ring-1 ring-solar-500/40">
            <SunMark />
          </span>
          <span className="font-display text-lg tracking-tight text-ink-50">
            SolarSite <span className="text-solar-400">Intelligence</span>
          </span>
        </Link>
        <div className="flex items-center gap-1 text-sm">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-md px-3 py-2 transition-colors ${
                pathname?.startsWith(l.href)
                  ? "text-ink-50"
                  : "text-ink-300 hover:text-ink-100"
              }`}
            >
              {l.label}
            </Link>
          ))}
          <Link
            href="/studio"
            className="ml-2 rounded-md bg-solar-500 px-4 py-2 font-medium text-ink-950 transition-colors hover:bg-solar-400"
          >
            Screen a Site
          </Link>
        </div>
      </nav>
    </header>
  );
}

function SunMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="3" fill="#e09526" />
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i * Math.PI) / 4;
        return (
          <line
            key={i}
            x1={8 + Math.cos(a) * 4.6}
            y1={8 + Math.sin(a) * 4.6}
            x2={8 + Math.cos(a) * 6.6}
            y2={8 + Math.sin(a) * 6.6}
            stroke="#e09526"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}
