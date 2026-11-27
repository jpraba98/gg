"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { findProduct, formatCad, sessionLength } from "@/data/shop";
import { createClient } from "@/lib/supabase/client";

type Order = {
  id: string;
  email: string | null;
  kind: "product" | "consultation";
  item: string;
  quantity: number;
  amount_cents: number;
  status: "paid" | "scheduled" | "completed" | "refunded";
  details: { topic?: string; times?: string; notes?: string; scheduled_for?: string; meet_via?: string; staff_note?: string } | null;
  created_at: string;
};

const FILTERS = [
  ["todo", "To schedule"],
  ["scheduled", "Scheduled"],
  ["completed", "Completed"],
  ["all", "All"],
] as const;

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Staff: paid consultations + PDF sales. Scheduling emails the member their time. */
export function OrdersManager() {
  const supabase = createClient();
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("todo");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Shown above the list so it survives the card moving to another filter after a save.
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    let q = supabase.from("purchases").select("*").order("created_at", { ascending: false }).limit(100);
    if (filter === "todo") q = q.eq("kind", "consultation").eq("status", "paid");
    else if (filter !== "all") q = q.eq("status", filter);
    const { data, error: err } = await q;
    setError(err ? "Couldn't load orders. Has the shop setup SQL been run in Supabase?" : null);
    setOrders((data as Order[]) ?? []);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  if (!supabase) return <p className="text-text-secondary">Supabase isn&apos;t configured.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl uppercase text-white">Orders</h2>
          <p className="text-sm text-text-secondary">
            Paid consultations and PDF sales. Scheduling a consultation emails the member their confirmed time.
          </p>
        </div>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <TabsList>
            {FILTERS.map(([v, label]) => (
              <TabsTrigger key={v} value={v}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {notice && (
        <p role="status" className="rounded-lg border border-gold-500/40 bg-gold-500/10 px-4 py-2 text-sm text-gold-400">
          {notice}
        </p>
      )}
      {loading ? (
        <p className="text-text-secondary">Loading...</p>
      ) : orders.length === 0 ? (
        <p className="text-text-secondary">
          {filter === "todo" ? "Nothing waiting to be scheduled." : "No orders here yet."}
        </p>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              onSaved={(m) => {
                setNotice(m);
                setTimeout(() => setNotice(null), 8000);
                load();
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function OrderCard({ order, onSaved }: { order: Order; onSaved: (message: string) => void }) {
  const d = order.details ?? {};
  const [when, setWhen] = useState("");
  const [meetVia, setMeetVia] = useState(d.meet_via ?? "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [refundArmed, setRefundArmed] = useState(false);
  const isConsult = order.kind === "consultation";
  const field = "h-10 rounded-lg border border-border bg-surface px-3 text-sm text-white focus-visible:border-gold-500 focus-visible:outline-none";

  async function save(status: Order["status"]) {
    if (status === "refunded" && !refundArmed) {
      setRefundArmed(true);
      setMsg("Refund the payment in Stripe first, then tap again to confirm.");
      setTimeout(() => setRefundArmed(false), 6000);
      return;
    }
    setRefundArmed(false);
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/staff/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: order.id,
        status,
        scheduledFor: status === "scheduled" && when ? new Date(when).toISOString() : undefined,
        meetVia,
        note,
      }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) return setMsg(data.error ?? "Couldn't save.");
    const who = order.email ?? "member";
    onSaved(
      status === "scheduled"
        ? data.emailed
          ? `Scheduled. ${who} emailed.`
          : `Scheduled, but the email to ${who} didn't send. Email them directly.`
        : `Order marked ${status}.`,
    );
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-white">
            {isConsult ? `Consultation · ${sessionLength(order.quantity)}` : findProduct(order.item)?.name ?? order.item}
            <span className="ml-2 text-sm font-normal text-gold-400">{formatCad(order.amount_cents)}</span>
          </p>
          <p className="text-xs text-text-secondary">
            {order.email ?? "no email"} · ordered {fmt(order.created_at)} ·{" "}
            <span className="uppercase tracking-wide text-gold-500">{order.status}</span>
          </p>
        </div>
        {order.email && (
          <a href={`mailto:${order.email}`} className="text-xs font-semibold text-gold-500 hover:underline">
            Email them
          </a>
        )}
      </div>

      {isConsult && (
        <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-[110px_1fr]">
          <dt className="text-text-secondary">Topic</dt>
          <dd className="text-white">{d.topic ?? "—"}</dd>
          <dt className="text-text-secondary">Times that work</dt>
          <dd className="text-white">{d.times ?? "—"}</dd>
          {d.notes && (
            <>
              <dt className="text-text-secondary">Notes</dt>
              <dd className="text-white">{d.notes}</dd>
            </>
          )}
          {d.scheduled_for && (
            <>
              <dt className="text-text-secondary">Scheduled</dt>
              <dd className="text-gold-400">
                {fmt(d.scheduled_for)}
                {d.meet_via ? ` · ${d.meet_via}` : ""}
              </dd>
            </>
          )}
        </dl>
      )}

      {isConsult && order.status !== "refunded" && order.status !== "completed" && (
        <div className="mt-4 grid gap-2 border-t border-border pt-4 sm:grid-cols-[auto_1fr_auto]">
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={field} aria-label="Date and time (Toronto)" />
          <input value={meetVia} onChange={(e) => setMeetVia(e.target.value)} placeholder="Where: Zoom/Google Meet link, phone, or address" className={field} />
          <Button size="sm" variant="gold" disabled={busy || !when} onClick={() => save("scheduled")}>
            {order.status === "scheduled" ? "Reschedule & email" : "Schedule & email"}
          </Button>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note in the email (what to bring, etc.)" className={`${field} sm:col-span-3`} />
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {isConsult && order.status === "scheduled" && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => save("completed")}>
            Mark completed
          </Button>
        )}
        {order.status !== "refunded" && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => save("refunded")}>
            {refundArmed ? "Tap again: mark refunded" : "Mark refunded"}
          </Button>
        )}
        {msg && <span className="text-xs text-gold-400">{msg}</span>}
      </div>
    </Card>
  );
}
