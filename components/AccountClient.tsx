"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  getSavedEmail,
  listDrafts,
  listPurchases,
  listReports,
  removeDraft,
  saveEmail,
  syncFromSupabase,
  type DraftSite,
} from "@/lib/store";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { fmtUsd, fmtZmw } from "@/lib/currency";
import type { Purchase, Report } from "@/lib/types";

export default function AccountClient() {
  const [email, setEmail] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState("");
  const [authedEmail, setAuthedEmail] = useState<string | null>(null);
  const [magicSent, setMagicSent] = useState(false);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [drafts, setDrafts] = useState<DraftSite[]>([]);

  const refresh = () => {
    setPurchases(listPurchases());
    setReports(listReports());
    setDrafts(listDrafts());
    setEmail(getSavedEmail());
  };

  useEffect(() => {
    refresh();
    const sb = getSupabase();
    if (sb) {
      sb.auth.getUser().then(async ({ data }) => {
        if (data.user?.email) {
          setAuthedEmail(data.user.email);
          await syncFromSupabase();
          refresh();
        }
      });
    }
  }, []);

  const identify = async () => {
    const e = emailInput.trim();
    if (!/.+@.+\..+/.test(e)) return;
    saveEmail(e);
    setEmail(e);
    const sb = getSupabase();
    if (sb) {
      await sb.auth.signInWithOtp({
        email: e,
        options: { emailRedirectTo: window.location.origin + "/account" },
      });
      setMagicSent(true);
    }
  };

  const purchasedReports = purchases
    .map((p) => ({ purchase: p, report: reports.find((r) => r.id === p.reportId) ?? null }))
    .filter((x) => x.purchase);

  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <h1 className="font-display text-3xl text-ink-50">Your account</h1>

      {/* Identity */}
      <div className="mt-6 rounded-xl border border-ink-800 bg-ink-900 p-5">
        {authedEmail ? (
          <p className="text-sm text-ink-200">
            Signed in as <span className="font-medium text-ink-50">{authedEmail}</span>
            <span className="ml-2 rounded-full border border-good/40 bg-good/10 px-2 py-0.5 text-[10px] text-good">
              Supabase account — purchases sync across devices
            </span>
          </p>
        ) : email ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-200">
              Purchases on this device are tied to{" "}
              <span className="font-medium text-ink-50">{email}</span>
            </p>
            {supabaseConfigured() && !magicSent && (
              <button
                onClick={() => {
                  setEmailInput(email);
                  identify();
                }}
                className="rounded-md border border-ink-600 px-3 py-1.5 text-xs text-ink-200 hover:border-solar-500"
              >
                Email me a sign-in link
              </button>
            )}
            {magicSent && <p className="text-xs text-good">Sign-in link sent — check your inbox.</p>}
          </div>
        ) : (
          <div>
            <p className="text-sm text-ink-200">
              Add your email to tie purchases to you{supabaseConfigured() ? " and sync across devices" : ""}.
            </p>
            <div className="mt-3 flex max-w-md gap-2">
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="you@company.com"
                className="flex-1 rounded-md border border-ink-700 bg-ink-850 px-3 py-2 text-sm text-ink-100 placeholder:text-ink-500 focus:border-solar-500 focus:outline-none"
              />
              <button
                onClick={identify}
                className="rounded-md bg-solar-500 px-4 text-sm font-semibold text-ink-950 hover:bg-solar-400"
              >
                Save
              </button>
            </div>
            {magicSent && <p className="mt-2 text-xs text-good">Sign-in link sent — check your inbox.</p>}
          </div>
        )}
      </div>

      {/* Purchased reports */}
      <h2 className="mt-10 font-display text-xl text-ink-100">Purchased reports</h2>
      {purchasedReports.length === 0 ? (
        <EmptyState
          text="No purchases yet. Screen a site in the Map Studio — the preview is free."
          cta="Open Map Studio"
          href="/studio"
        />
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {purchasedReports.map(({ purchase, report }) => (
            <div key={purchase.reportId} className="rounded-xl border border-ink-800 bg-ink-900 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink-100">
                    {report?.site.placeName ||
                      (report
                        ? `${report.site.point.lat.toFixed(4)}, ${report.site.point.lng.toFixed(4)}`
                        : purchase.reportId)}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-400">
                    {new Date(purchase.purchasedAt).toLocaleDateString()} ·{" "}
                    {fmtUsd(purchase.amountUsd)} ({fmtZmw(purchase.amountZmw)}) · {purchase.method}
                    {purchase.mode === "sandbox" && (
                      <span className="ml-1.5 rounded bg-warn/15 px-1.5 py-0.5 text-[10px] text-warn">sandbox</span>
                    )}
                  </p>
                </div>
                {report && (
                  <span
                    className={`shrink-0 font-mono text-lg ${
                      report.score >= 70 ? "text-good" : report.score >= 45 ? "text-warn" : "text-bad"
                    }`}
                  >
                    {report.score}
                  </span>
                )}
              </div>
              <div className="mt-3 flex gap-2">
                <Link
                  href={`/report/${purchase.reportId}`}
                  className="rounded-md bg-solar-500 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-solar-400"
                >
                  Open report
                </Link>
                <Link
                  href={`/report/${purchase.reportId}?print=1`}
                  className="rounded-md border border-ink-600 px-3 py-1.5 text-xs text-ink-200 hover:border-ink-400"
                >
                  PDF
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Draft sites */}
      <h2 className="mt-10 font-display text-xl text-ink-100">Saved draft sites</h2>
      {drafts.length === 0 ? (
        <EmptyState text="Draft site selections you save in the studio appear here." cta="Screen a site" href="/studio" />
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {drafts.map((d) => (
            <div key={d.id} className="rounded-xl border border-ink-800 bg-ink-900 p-4">
              <p className="truncate text-sm font-medium text-ink-100">{d.name}</p>
              <p className="mt-0.5 font-mono text-xs text-ink-400">
                {d.lat.toFixed(4)}, {d.lng.toFixed(4)} · {d.targetMw} MW
              </p>
              <div className="mt-3 flex gap-2">
                <Link
                  href={`/studio?lat=${d.lat}&lng=${d.lng}&mw=${d.targetMw}`}
                  className="rounded-md border border-solar-500/50 px-3 py-1.5 text-xs text-solar-300 hover:bg-solar-500/10"
                >
                  Open in studio
                </Link>
                <button
                  onClick={() => {
                    removeDraft(d.id);
                    refresh();
                  }}
                  className="rounded-md border border-ink-700 px-3 py-1.5 text-xs text-ink-400 hover:text-bad"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Recent analyses */}
      <h2 className="mt-10 font-display text-xl text-ink-100">Recent analyses (previews)</h2>
      {reports.filter((r) => !purchases.some((p) => p.reportId === r.id)).length === 0 ? (
        <EmptyState text="Free preview analyses you run appear here for 40 most recent sites." cta="Analyze a site" href="/studio" />
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {reports
            .filter((r) => !purchases.some((p) => p.reportId === r.id))
            .slice(0, 9)
            .map((r) => (
              <Link
                key={r.id}
                href={`/report/${r.id}`}
                className="rounded-xl border border-ink-800 bg-ink-900 p-4 transition-colors hover:border-ink-600"
              >
                <div className="flex items-center justify-between">
                  <p className="truncate text-sm text-ink-200">
                    {r.site.placeName || `${r.site.point.lat.toFixed(3)}, ${r.site.point.lng.toFixed(3)}`}
                  </p>
                  <span
                    className={`font-mono text-sm ${
                      r.score >= 70 ? "text-good" : r.score >= 45 ? "text-warn" : "text-bad"
                    }`}
                  >
                    {r.score}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-ink-500">
                  {new Date(r.createdAt).toLocaleDateString()} · {r.site.targetMw} MW · preview
                </p>
              </Link>
            ))}
        </div>
      )}
    </div>
  );
}

function EmptyState({ text, cta, href }: { text: string; cta: string; href: string }) {
  return (
    <div className="mt-4 rounded-xl border border-dashed border-ink-700 p-8 text-center">
      <p className="text-sm text-ink-400">{text}</p>
      <Link
        href={href}
        className="mt-3 inline-block rounded-md border border-solar-500/50 px-4 py-2 text-xs font-medium text-solar-300 hover:bg-solar-500/10"
      >
        {cta}
      </Link>
    </div>
  );
}
