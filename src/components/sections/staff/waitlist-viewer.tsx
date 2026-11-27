"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

type Row = { id: string; list: string; email: string; name: string | null; consent: boolean; source: string | null; created_at: string };

/** Staff: event waitlist sign-ups, with CSV export for the ticket-drop email. */
export function WaitlistViewer() {
  const supabase = createClient();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from("waitlist")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data, error: err }) => {
        setError(err ? "Couldn't load the waitlist. Has the waitlist SQL been run in Supabase?" : null);
        setRows((data as Row[]) ?? []);
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function exportCsv() {
    const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const csv = [
      "name,email,consent,source,joined",
      ...rows.map((r) => [q(r.name ?? ""), q(r.email), r.consent ? "yes" : "no", q(r.source ?? ""), r.created_at.slice(0, 10)].join(",")),
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `waitlist-love-in-the-6ix-s3-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (!supabase) return <p className="text-text-secondary">Supabase isn&apos;t configured.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl uppercase text-white">Waitlist</h2>
          <p className="text-sm text-text-secondary">
            Love in the 6ix Season 3 · <span className="text-gold-400">{rows.length} signed up</span>
          </p>
        </div>
        <Button size="sm" variant="outline" disabled={!rows.length} onClick={exportCsv}>
          <Download className="mr-1.5 h-4 w-4" aria-hidden="true" /> Export CSV
        </Button>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {loading ? (
        <p className="text-text-secondary">Loading...</p>
      ) : rows.length === 0 ? (
        <p className="text-text-secondary">No sign-ups yet.</p>
      ) : (
        <Card className="divide-y divide-border">
          {rows.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
              <span className="text-white">
                {r.name ? `${r.name} · ` : ""}
                {r.email}
              </span>
              <span className="text-xs text-text-secondary">
                {r.source ?? "site"} · {new Date(r.created_at).toLocaleDateString("en-CA", { timeZone: "America/Toronto" })}
              </span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
