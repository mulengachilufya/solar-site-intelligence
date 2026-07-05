"use client";

import { getSupabase } from "./supabase";
import type { Purchase, Report } from "./types";

/**
 * Client data store. Reports and purchases are always cached in localStorage
 * so the demo works with zero configuration; when Supabase is configured and
 * the user is signed in, the same records are mirrored to Postgres so they
 * survive across devices (schema: supabase/migrations/0001_init.sql).
 */

const REPORTS_KEY = "ssi.reports.v1";
const PURCHASES_KEY = "ssi.purchases.v1";
const EMAIL_KEY = "ssi.email.v1";
const DRAFTS_KEY = "ssi.drafts.v1";

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked — demo mode degrades silently
  }
}

// ── Reports ─────────────────────────────────────────────────────────────────

export function saveReport(report: Report) {
  const all = readJson<Record<string, Report>>(REPORTS_KEY, {});
  all[report.id] = report;
  // Keep the cache bounded (most recent 40).
  const ids = Object.keys(all);
  if (ids.length > 40) {
    ids
      .sort((a, b) => (all[a].createdAt < all[b].createdAt ? -1 : 1))
      .slice(0, ids.length - 40)
      .forEach((id) => delete all[id]);
  }
  writeJson(REPORTS_KEY, all);
  void mirrorReport(report);
}

export function getReport(id: string): Report | null {
  const all = readJson<Record<string, Report>>(REPORTS_KEY, {});
  return all[id] ?? null;
}

export function listReports(): Report[] {
  const all = readJson<Record<string, Report>>(REPORTS_KEY, {});
  return Object.values(all).sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1));
}

async function mirrorReport(report: Report) {
  const sb = getSupabase();
  if (!sb) return;
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  await sb.from("reports").upsert({
    id: report.id,
    user_id: data.user.id,
    payload: report,
    score: report.score,
    verdict: report.verdict,
    lat: report.site.point.lat,
    lng: report.site.point.lng,
    created_at: report.createdAt,
  });
}

// ── Purchases ───────────────────────────────────────────────────────────────

export function savePurchase(p: Purchase) {
  const all = readJson<Purchase[]>(PURCHASES_KEY, []);
  if (!all.some((x) => x.reportId === p.reportId)) {
    all.unshift(p);
    writeJson(PURCHASES_KEY, all);
  }
  void mirrorPurchase(p);
}

export function listPurchases(): Purchase[] {
  return readJson<Purchase[]>(PURCHASES_KEY, []);
}

export function isPurchased(reportId: string): boolean {
  return listPurchases().some((p) => p.reportId === reportId);
}

async function mirrorPurchase(p: Purchase) {
  const sb = getSupabase();
  if (!sb) return;
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  await sb.from("purchases").upsert(
    {
      report_id: p.reportId,
      user_id: data.user.id,
      email: p.email,
      amount_usd: p.amountUsd,
      amount_zmw: p.amountZmw,
      method: p.method,
      reference: p.reference,
      mode: p.mode,
      purchased_at: p.purchasedAt,
    },
    { onConflict: "report_id" }
  );
}

/** Pull purchases + reports from Supabase into the local cache (on sign-in). */
export async function syncFromSupabase(): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return;

  const [reports, purchases] = await Promise.all([
    sb.from("reports").select("payload").eq("user_id", auth.user.id),
    sb.from("purchases").select("*").eq("user_id", auth.user.id),
  ]);

  if (reports.data) {
    const all = readJson<Record<string, Report>>(REPORTS_KEY, {});
    for (const row of reports.data as { payload: Report }[]) {
      if (row.payload?.id) all[row.payload.id] = row.payload;
    }
    writeJson(REPORTS_KEY, all);
  }
  if (purchases.data) {
    const local = readJson<Purchase[]>(PURCHASES_KEY, []);
    for (const row of purchases.data as any[]) {
      if (!local.some((p) => p.reportId === row.report_id)) {
        local.push({
          reportId: row.report_id,
          email: row.email,
          amountUsd: Number(row.amount_usd),
          amountZmw: Number(row.amount_zmw),
          method: row.method,
          reference: row.reference,
          purchasedAt: row.purchased_at,
          mode: row.mode,
        });
      }
    }
    writeJson(PURCHASES_KEY, local);
  }
}

// ── Email / identity (demo mode) ────────────────────────────────────────────

export function getSavedEmail(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(EMAIL_KEY);
}

export function saveEmail(email: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(EMAIL_KEY, email);
}

// ── Draft sites (saved selections before purchase) ──────────────────────────

export interface DraftSite {
  id: string;
  name: string;
  lat: number;
  lng: number;
  targetMw: number;
  savedAt: string;
}

export function saveDraft(d: DraftSite) {
  const all = readJson<DraftSite[]>(DRAFTS_KEY, []);
  all.unshift(d);
  writeJson(DRAFTS_KEY, all.slice(0, 25));
}

export function listDrafts(): DraftSite[] {
  return readJson<DraftSite[]>(DRAFTS_KEY, []);
}

export function removeDraft(id: string) {
  writeJson(
    DRAFTS_KEY,
    readJson<DraftSite[]>(DRAFTS_KEY, []).filter((d) => d.id !== id)
  );
}
