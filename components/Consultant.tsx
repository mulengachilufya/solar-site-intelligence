"use client";

import { useEffect, useRef, useState } from "react";
import { listPurchases, getReport } from "@/lib/store";
import type { Report } from "@/lib/types";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "What should I verify first before spending money on this site?",
  "Why did the score come out where it did?",
  "How risky is the grid connection here?",
  "Compare this to my other purchased site",
];

/** AI Site Consultant — chat scoped to one purchased report's data. */
export default function Consultant({ report }: { report: Report }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || busy) return;
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setBusy(true);

    // For "compare" questions, attach the user's most recent other purchase.
    let compareReport: Report | null = null;
    if (/other site|compare/i.test(content)) {
      const other = listPurchases().find((p) => p.reportId !== report.id);
      if (other) compareReport = getReport(other.reportId);
    }

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report, compareReport, messages: next }),
      });
      const json = await res.json();
      setMessages([...next, { role: "assistant", content: json.reply ?? "No reply." }]);
    } catch {
      setMessages([
        ...next,
        { role: "assistant", content: "The consultant is unreachable right now — please try again." },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-ink-800 bg-ink-900">
      <div className="border-b border-ink-800 px-5 py-4">
        <h2 className="font-display text-lg text-ink-50">AI Site Consultant</h2>
        <p className="mt-0.5 text-xs text-ink-400">
          Answers are grounded in this report&apos;s data ({report.id}) — not general knowledge.
        </p>
      </div>

      <div ref={scrollRef} className="max-h-96 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="rounded-full border border-ink-600 px-3 py-1.5 text-xs text-ink-300 hover:border-solar-500 hover:text-solar-300"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-4 py-2.5 text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-solar-500/15 text-ink-100"
                  : "border border-ink-700 bg-ink-850 text-ink-200"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex justify-start">
            <div className="animate-pulse-soft rounded-lg border border-ink-700 bg-ink-850 px-4 py-2.5 text-sm text-ink-400">
              Consulting the report…
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex gap-2 border-t border-ink-800 p-4"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about this site…"
          className="flex-1 rounded-md border border-ink-700 bg-ink-850 px-3.5 py-2.5 text-sm text-ink-100 placeholder:text-ink-500 focus:border-solar-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="rounded-md bg-solar-500 px-5 text-sm font-semibold text-ink-950 hover:bg-solar-400 disabled:bg-ink-700 disabled:text-ink-400"
        >
          Send
        </button>
      </form>
    </section>
  );
}
