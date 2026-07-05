"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ScoreGauge from "./ScoreGauge";
import { fmtUsd, fmtZmw, priceZmw, REPORT_PRICE_USD } from "@/lib/currency";
import {
  getReport,
  getSavedEmail,
  isPurchased,
  saveEmail,
  savePurchase,
} from "@/lib/store";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import type { Report } from "@/lib/types";

type Method = "card" | "momo";

export default function CheckoutClient({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [report, setReport] = useState<Report | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [email, setEmail] = useState("");
  const [method, setMethod] = useState<Method>("momo");
  const [currency, setCurrency] = useState<"ZMW" | "USD">("ZMW");
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setReport(getReport(reportId));
    setEmail(getSavedEmail() ?? "");
    if (isPurchased(reportId)) setDone(true);
    setLoaded(true);
  }, [reportId]);

  if (!loaded) return <div className="p-16 text-center text-ink-400">Loading…</div>;

  if (!report) {
    return (
      <div className="mx-auto max-w-lg px-5 py-24 text-center">
        <h1 className="font-display text-2xl text-ink-100">Report not found on this device</h1>
        <p className="mt-3 text-sm text-ink-400">
          Run the analysis again from the Map Studio, then purchase from the preview.
        </p>
        <Link href="/studio" className="mt-6 inline-block rounded-md bg-solar-500 px-5 py-2.5 text-sm font-semibold text-ink-950">
          Open Map Studio
        </Link>
      </div>
    );
  }

  const pay = async () => {
    if (!/.+@.+\..+/.test(email)) {
      setError("Enter a valid email — your report and receipt are attached to it.");
      return;
    }
    setError(null);
    setPaying(true);
    saveEmail(email);

    // If Supabase auth is configured, kick off a magic-link so the purchase
    // lands in a durable account (non-blocking — checkout proceeds either way).
    const sb = getSupabase();
    if (sb) {
      sb.auth
        .signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + "/account" } })
        .catch(() => {});
    }

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId, email, method, currency }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? "Payment failed");

      if (json.mode === "live" && json.paymentLink) {
        // Real Flutterwave flow: redirect to hosted payment page.
        window.location.href = json.paymentLink;
        return;
      }

      // Sandbox flow: record the purchase and unlock immediately.
      savePurchase({
        reportId,
        email,
        amountUsd: json.amountUsd,
        amountZmw: json.amountZmw,
        method: method === "momo" ? "Mobile money (sandbox)" : "Card (sandbox)",
        reference: json.reference,
        purchasedAt: new Date().toISOString(),
        mode: "sandbox",
      });
      setDone(true);
      setTimeout(() => router.push(`/report/${reportId}`), 1200);
    } catch (e: any) {
      setError(e?.message ?? "Payment failed — please retry");
    } finally {
      setPaying(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-lg px-5 py-24 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-good/15 text-2xl text-good">✓</div>
        <h1 className="mt-4 font-display text-2xl text-ink-50">Report unlocked</h1>
        <p className="mt-2 text-sm text-ink-400">
          Saved to your account under {email || "your email"}. Redirecting to the full report…
        </p>
        <Link
          href={`/report/${reportId}`}
          className="mt-6 inline-block rounded-md bg-solar-500 px-6 py-2.5 text-sm font-semibold text-ink-950"
        >
          Open full report
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-8 px-5 py-12 md:grid-cols-[1fr,20rem]">
      {/* ── What you're buying ─────────────────────────────────────────── */}
      <div>
        <h1 className="font-display text-2xl text-ink-50">Unlock the full feasibility report</h1>
        <p className="mt-1 text-sm text-ink-400">
          {report.site.placeName || `${report.site.point.lat.toFixed(4)}, ${report.site.point.lng.toFixed(4)}`} ·{" "}
          {report.site.targetMw} MW · Report {report.id}
        </p>

        <div className="mt-6 rounded-xl border border-ink-800 bg-ink-900 p-5">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-ink-400">
            Exactly what unlocks
          </p>
          <ul className="mt-3 space-y-2.5 text-sm text-ink-200">
            {[
              "Full 8-section technical report: solar resource, terrain & engineering, grid & infrastructure, environmental, water & hydrology, land & access, climate, financial snapshot",
              "Fatal-flaw check with the exact constraint that triggered any failure",
              "All charts unlocked: monthly irradiance, elevation cross-section, rainfall & temperature profiles, score composition",
              "Indicative financial snapshot: CAPEX range, capacity factor, LCOE band — with stated assumptions",
              "PDF download, and the report saved permanently to your account for re-download",
              "AI Site Consultant — chat grounded in this report's actual numbers",
            ].map((item, i) => (
              <li key={i} className="flex gap-2.5">
                <span className="mt-0.5 text-good">✓</span>
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-ink-800 pt-3 text-xs text-ink-400">
            One-off purchase. No subscription, no recurring charge. The preview score you saw
            ({report.score}/100 · {report.verdict}) is final — buying reveals the detail behind it,
            it does not change the verdict.
          </p>
        </div>

        <div className="mt-4 flex items-center gap-4 rounded-xl border border-ink-800 bg-ink-900 p-5">
          <ScoreGauge score={report.score} size={92} label="Score" />
          <div className="text-sm text-ink-300">
            <p className="font-medium text-ink-100">{report.verdict}</p>
            <p className="mt-1 text-xs leading-relaxed">
              {report.fatalFlaws.length > 0
                ? `${report.fatalFlaws.length} fatal issue(s) flagged — the full report names the exact triggers.`
                : "No fatal flaws detected across the five hard checks."}
            </p>
          </div>
        </div>
      </div>

      {/* ── Payment panel ──────────────────────────────────────────────── */}
      <div className="h-fit rounded-xl border border-ink-800 bg-ink-900 p-5">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-ink-300">Total</span>
          <div className="text-right">
            <p className="font-mono text-2xl text-solar-300">
              {currency === "ZMW" ? fmtZmw(priceZmw()) : fmtUsd(REPORT_PRICE_USD)}
            </p>
            <p className="text-[11px] text-ink-400">
              {currency === "ZMW" ? `≈ ${fmtUsd(REPORT_PRICE_USD)}` : `≈ ${fmtZmw(priceZmw())}`}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <label className="text-xs text-ink-300">Email (receipt + account)</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="mt-1 w-full rounded-md border border-ink-700 bg-ink-850 px-3 py-2.5 text-sm text-ink-100 placeholder:text-ink-500 focus:border-solar-500 focus:outline-none"
          />
          <p className="mt-1 text-[10px] leading-relaxed text-ink-500">
            {supabaseConfigured()
              ? "We'll email you a sign-in link so this purchase is saved to your account."
              : "Your purchase is stored on this device and tied to this email."}
          </p>
        </div>

        <div className="mt-4">
          <label className="text-xs text-ink-300">Pay with</label>
          <div className="mt-1 space-y-1.5">
            <MethodOption
              active={method === "momo"}
              onClick={() => {
                setMethod("momo");
                setCurrency("ZMW");
              }}
              title="Mobile money"
              subtitle="Airtel Money · MTN MoMo"
            />
            <MethodOption
              active={method === "card"}
              onClick={() => setMethod("card")}
              title="Card"
              subtitle="Visa · Mastercard"
            />
          </div>
        </div>

        <div className="mt-4">
          <label className="text-xs text-ink-300">Currency</label>
          <div className="mt-1 grid grid-cols-2 gap-1 rounded-md border border-ink-700 p-1">
            {(["ZMW", "USD"] as const).map((c) => (
              <button
                key={c}
                onClick={() => setCurrency(c)}
                className={`rounded py-1.5 text-xs font-medium ${
                  currency === c ? "bg-solar-500 text-ink-950" : "text-ink-300 hover:text-ink-100"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={pay}
          disabled={paying}
          className="mt-5 w-full rounded-md bg-solar-500 py-3 text-sm font-semibold text-ink-950 hover:bg-solar-400 disabled:bg-ink-700 disabled:text-ink-400"
        >
          {paying ? "Processing…" : `Pay ${currency === "ZMW" ? fmtZmw(priceZmw()) : fmtUsd(REPORT_PRICE_USD)}`}
        </button>
        {error && <p className="mt-2 text-xs text-bad">{error}</p>}
        <p className="mt-3 text-center text-[10px] leading-relaxed text-ink-500">
          Payments via Flutterwave (card + mobile money). If merchant credentials aren&apos;t
          connected on this deployment, checkout runs in{" "}
          <span className="text-warn">clearly-labeled sandbox mode</span> and no real charge is
          made.
        </p>
      </div>
    </div>
  );
}

function MethodOption({
  active,
  onClick,
  title,
  subtitle,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-left transition-colors ${
        active ? "border-solar-500 bg-solar-500/10" : "border-ink-700 bg-ink-850 hover:border-ink-500"
      }`}
    >
      <span>
        <span className="block text-sm text-ink-100">{title}</span>
        <span className="block text-[11px] text-ink-400">{subtitle}</span>
      </span>
      <span
        className={`h-3.5 w-3.5 rounded-full border-2 ${
          active ? "border-solar-400 bg-solar-400" : "border-ink-500"
        }`}
      />
    </button>
  );
}
