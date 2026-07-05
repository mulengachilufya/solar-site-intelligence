import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

/**
 * AI Site Consultant. Grounded strictly in the purchased report's JSON,
 * which is passed as system context — the model is instructed to answer from
 * those numbers, not general knowledge.
 */
export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        reply:
          "The AI Site Consultant is not configured on this deployment yet (missing ANTHROPIC_API_KEY). Your report data is complete and downloadable — the consultant simply adds conversational Q&A on top of it.",
        configured: false,
      },
      { status: 200 }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const report = body?.report;
  const messages = Array.isArray(body?.messages) ? body.messages : [];
  const compareReport = body?.compareReport ?? null;
  if (!report?.id || messages.length === 0) {
    return NextResponse.json({ error: "report and messages required" }, { status: 400 });
  }

  const system = `You are the SolarSite Intelligence Site Consultant — a pragmatic utility-scale solar development advisor for African and emerging markets.

You are answering questions about ONE specific purchased feasibility report. The full structured report data is below. Ground every quantitative answer in these exact numbers; never invent site data that is not in the report. If a question needs data the report does not contain (soil bearing capacity, land price, PPA terms), say so plainly and suggest the right next diligence step.

Sections marked "source":"estimated" are benchmark estimates, not live measurements — caveat them when they matter to the answer. The financial snapshot is directional screening only, never a substitute for a bankable feasibility study; say so if the user leans on it too hard.

Be direct and concise. Developers reading you are deciding whether to spend months and money on this site.

REPORT DATA:
${JSON.stringify(report)}
${compareReport ? `\nCOMPARISON REPORT (the user's other site, for compare questions):\n${JSON.stringify(compareReport)}` : ""}`;

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5",
        max_tokens: 1024,
        system,
        messages: messages
          .slice(-12)
          .map((m: any) => ({
            role: m.role === "assistant" ? "assistant" : "user",
            content: String(m.content ?? "").slice(0, 4000),
          })),
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      console.error("Anthropic API error", res.status, detail.slice(0, 300));
      return NextResponse.json(
        { reply: "The consultant hit a temporary error — please try again.", configured: true },
        { status: 200 }
      );
    }

    const json = await res.json();
    const reply =
      json?.content?.filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n") ??
      "(empty response)";
    return NextResponse.json({ reply, configured: true });
  } catch (e) {
    console.error("chat failed", e);
    return NextResponse.json(
      { reply: "The consultant is unreachable right now — please try again shortly.", configured: true },
      { status: 200 }
    );
  }
}
