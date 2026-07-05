import { NextRequest, NextResponse } from "next/server";
import { REPORT_PRICE_USD, priceZmw } from "@/lib/currency";

/**
 * Checkout endpoint, Flutterwave-shaped.
 *
 * LIVE MODE (FLW_SECRET_KEY set): creates a real Flutterwave payment link for
 * card / Airtel Money / MTN MoMo and returns it for redirect. The success
 * webhook/verify flow completes the purchase.
 *
 * SANDBOX MODE (no keys): returns a simulated confirmation immediately, with
 * mode:"sandbox" so the UI labels it honestly. The client records the
 * purchase and unlocks the report — the exact flow that goes live when
 * merchant credentials are added.
 */
export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { reportId, email, method, currency } = body ?? {};
  if (!reportId || !email || !/.+@.+\..+/.test(String(email))) {
    return NextResponse.json({ error: "reportId and a valid email are required" }, { status: 400 });
  }

  const amountUsd = REPORT_PRICE_USD;
  const amountZmw = priceZmw(amountUsd);
  const payCurrency = currency === "ZMW" ? "ZMW" : "USD";
  const amount = payCurrency === "ZMW" ? amountZmw : amountUsd;
  const reference = `SSI-${reportId}-${Date.now().toString(36)}`;

  const secret = process.env.FLW_SECRET_KEY;
  if (secret) {
    try {
      const res = await fetch("https://api.flutterwave.com/v3/payments", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tx_ref: reference,
          amount,
          currency: payCurrency,
          redirect_url: `${req.nextUrl.origin}/report/${reportId}?paid=1&ref=${reference}`,
          customer: { email },
          payment_options:
            method === "momo" ? "mobilemoneyzambia" : "card,mobilemoneyzambia",
          customizations: {
            title: "SolarSite Intelligence",
            description: `Full feasibility report ${reportId}`,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.data?.link) {
        throw new Error(json?.message ?? `Flutterwave ${res.status}`);
      }
      return NextResponse.json({
        mode: "live",
        paymentLink: json.data.link,
        reference,
        amountUsd,
        amountZmw,
      });
    } catch (e) {
      console.error("flutterwave error", e);
      return NextResponse.json(
        { error: "Payment provider error — please retry" },
        { status: 502 }
      );
    }
  }

  // Sandbox: simulate an approved payment.
  return NextResponse.json({
    mode: "sandbox",
    status: "successful",
    reference,
    amountUsd,
    amountZmw,
    message:
      "Sandbox payment approved (no merchant credentials configured). Set FLW_SECRET_KEY to process real card and mobile-money payments.",
  });
}
