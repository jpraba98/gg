import Link from "next/link";
import { BarChart3, CalendarClock, FileDown, Music2, Sparkles } from "lucide-react";

import { Card } from "@/components/ui/card";
import { findProduct, formatCad } from "@/data/shop";
import { createClient } from "@/lib/supabase/server";

type Purchase = {
  id: string;
  kind: "product" | "consultation";
  item: string;
  quantity: number;
  amount_cents: number;
  status: string;
  details: { topic?: string; times?: string; scheduled_for?: string; meet_via?: string } | null;
  created_at: string;
};
type ToolResult = { tool: "event" | "streams" | "check"; data: Record<string, unknown>; updated_at: string };

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Toronto", month: "short", day: "numeric", year: "numeric" });
const money = (n: unknown) => {
  const v = Number(n);
  return Number.isFinite(v) ? `${v < 0 ? "-" : ""}$${Math.abs(v).toLocaleString("en-CA", { maximumFractionDigits: 2 })}` : "—";
};
const statusLabel: Record<string, string> = {
  paid: "Paid · we'll confirm your time",
  scheduled: "Scheduled",
  completed: "Completed",
  refunded: "Refunded",
};

/** Dashboard: purchases (consultations + downloads) and saved tool results. */
export async function MemberExtras({ userId }: { userId: string }) {
  const supabase = createClient();
  if (!supabase) return null;
  const [{ data: purchases }, { data: results }] = await Promise.all([
    supabase.from("purchases").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
    supabase.from("tool_results").select("tool, data, updated_at").eq("user_id", userId),
  ]);
  const byTool = Object.fromEntries(((results ?? []) as ToolResult[]).map((r) => [r.tool, r]));

  return (
    <div className="mt-12 grid gap-6 lg:grid-cols-2">
      <Card id="purchases" className="scroll-mt-24 p-6">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-gold-500" aria-hidden="true" />
          <h2 className="font-display text-2xl uppercase text-white">My Purchases</h2>
        </div>
        {(purchases ?? []).length === 0 ? (
          <p className="mt-4 text-sm text-text-secondary">
            Nothing yet.{" "}
            <Link href="/services#consultation" className="text-gold-500 hover:underline">
              Book a 1-hour consultation
            </Link>{" "}
            ($50/hr).
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {(purchases as Purchase[]).map((p) => {
              const product = p.kind === "product" ? findProduct(p.item) : null;
              return (
                <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-white">
                      {p.kind === "consultation" ? `Consultation · ${p.quantity} hr${p.quantity > 1 ? "s" : ""}` : product?.name ?? p.item}
                    </p>
                    <p className="text-xs text-text-secondary">
                      {date(p.created_at)} · {formatCad(p.amount_cents)}
                      {p.kind === "consultation" && p.details?.topic ? ` · ${p.details.topic}` : ""}
                    </p>
                    {p.kind === "consultation" && (
                      <p className="mt-1 text-xs text-gold-400">
                        {p.status === "scheduled" && p.details?.scheduled_for
                          ? `Scheduled · ${new Date(p.details.scheduled_for).toLocaleString("en-CA", { timeZone: "America/Toronto", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}${p.details.meet_via ? ` · ${p.details.meet_via}` : ""}`
                          : statusLabel[p.status] ?? p.status}
                      </p>
                    )}
                  </div>
                  {p.kind === "product" && p.status !== "refunded" && (
                    <a
                      href={`/api/shop/download?item=${encodeURIComponent(p.item)}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/50 px-3 py-1.5 text-xs font-semibold text-gold-500 hover:bg-gold-500/10"
                    >
                      <FileDown className="h-3.5 w-3.5" aria-hidden="true" /> Download
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card id="tools" className="scroll-mt-24 p-6">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-gold-500" aria-hidden="true" />
          <h2 className="font-display text-2xl uppercase text-white">My Tool Results</h2>
        </div>
        <div className="mt-4 space-y-3">
          <ToolRow
            icon={<BarChart3 className="h-4 w-4" />}
            title="Event Profit"
            href="/tools#event"
            result={byTool.event}
            summary={(d) => `${money(d.profit)} projected profit · ${d.verdict ?? ""}${d.breakEven ? ` · break even at ${d.breakEven} tickets` : ""}`}
          />
          <ToolRow
            icon={<Music2 className="h-4 w-4" />}
            title="Stream Royalties"
            href="/tools#streams"
            result={byTool.streams}
            summary={(d) => `${money(d.takeHome)} take-home from ${Number(d.streams ?? 0).toLocaleString("en-CA")} streams${d.paidOff === true ? " · release paid off" : ""}`}
          />
          <ToolRow
            icon={<Sparkles className="h-4 w-4" />}
            title="Artist Check"
            href="/tools#check"
            result={byTool.check}
            summary={(d) => `${d.score}/100 · ${d.level ?? ""}`}
          />
        </div>
      </Card>
    </div>
  );
}

function ToolRow({
  icon,
  title,
  href,
  result,
  summary,
}: {
  icon: React.ReactNode;
  title: string;
  href: string;
  result?: ToolResult;
  summary: (d: Record<string, unknown>) => string;
}) {
  return (
    <Link href={href} className="flex items-start gap-3 rounded-lg border border-border p-3 transition-colors hover:border-gold-500/50">
      <span className="mt-0.5 text-gold-500" aria-hidden="true">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-white">{title}</span>
        <span className="block text-xs text-text-secondary">
          {result ? `${summary(result.data)} · saved ${date(result.updated_at)}` : "Not used yet. Try it free."}
        </span>
      </span>
    </Link>
  );
}
