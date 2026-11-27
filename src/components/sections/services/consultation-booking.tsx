"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, CheckCircle2, FileDown, Lock } from "lucide-react";

import { Container } from "@/components/shared/container";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  CONSULTATION,
  formatCad,
  purchasableProducts,
  sessionLength,
} from "@/data/shop";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const field =
  "w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-sm text-white placeholder:text-text-secondary/60 focus-visible:border-gold-500 focus-visible:outline-none";

async function startCheckout(body: object): Promise<string | null> {
  const res = await fetch("/api/shop/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (data.needsAccount) {
    window.location.href = `/signup?next=${encodeURIComponent(window.location.pathname + "#consultation")}`;
    return null;
  }
  if (!res.ok || !data.url)
    return data.error ?? "Something went wrong. Try again.";
  window.location.href = data.url;
  return null;
}

/** Services page: paid 30-minute consultations (and, once live, PDF downloads). */
export function ConsultationBooking() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [sessions, setSessions] = useState(1);
  const [topic, setTopic] = useState("");
  const [times, setTimes] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const products = purchasableProducts();

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return setSignedIn(false);
    supabase.auth.getUser().then(({ data }) => setSignedIn(Boolean(data.user)));
  }, []);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!topic) return setError("Pick what you want to work on.");
    if (times.trim().length < 6)
      return setError("Give us a few days and times that work for you.");
    setBusy("consult");
    setError(null);
    const err = await startCheckout({
      kind: "consultation",
      sessions,
      topic,
      times,
      notes,
    });
    if (err) {
      setError(err);
      setBusy(null);
    }
  }

  const next = encodeURIComponent("/services#consultation");

  return (
    <section
      id="consultation"
      className="scroll-mt-24 border-t border-border py-24"
    >
      <Container>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-start">
          <div>
            <p className="section-label-gold">Book &amp; Pay</p>
            <h2 className="mt-3 font-display text-4xl uppercase text-white sm:text-5xl">
              30-Minute <span className="text-gold-500">Consultation</span>
            </h2>
            <p className="mt-4 max-w-md text-text-secondary">
              {CONSULTATION.description}
            </p>
            <ul className="mt-6 space-y-2 text-sm text-white">
              {[
                `${formatCad(CONSULTATION.pricePerSessionCents)} for a focused 30-minute session`,
                "Pay securely by card. Receipt by email",
                "We confirm your exact time within 24 hours",
              ].map((t) => (
                <li key={t} className="flex gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-gold-500"
                    aria-hidden="true"
                  />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <Card className="border-gold-500/40 p-6 sm:p-8">
            {signedIn === false ? (
              <div className="space-y-4 text-center">
                <Lock
                  className="mx-auto h-7 w-7 text-gold-500"
                  aria-hidden="true"
                />
                <p className="font-display text-2xl uppercase text-white">
                  Free account needed
                </p>
                <p className="text-sm text-text-secondary">
                  Bookings and receipts live in your dashboard. It takes 30
                  seconds.
                </p>
                <Button asChild variant="gold" className="w-full">
                  <Link href={`/signup?next=${next}`}>
                    Sign Up Free to Book
                  </Link>
                </Button>
                <p className="text-sm text-text-secondary">
                  Already a member?{" "}
                  <Link
                    href={`/login?next=${next}`}
                    className="font-semibold text-gold-500 hover:underline"
                  >
                    Log in
                  </Link>
                </p>
              </div>
            ) : (
              <form onSubmit={pay} className="space-y-5">
                {CONSULTATION.maxSessions > 1 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                      How long?
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {Array.from(
                        { length: CONSULTATION.maxSessions },
                        (_, i) => i + 1,
                      ).map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setSessions(h)}
                          className={cn(
                            "rounded-lg border px-3 py-3 text-center transition-colors",
                            sessions === h
                              ? "border-gold-500 bg-gold-500/10 text-gold-400"
                              : "border-border text-text-secondary hover:border-gold-500/50",
                          )}
                        >
                          <span className="block whitespace-nowrap font-display text-xl sm:text-2xl">
                            {sessionLength(h).toUpperCase()}
                          </span>
                          <span className="text-xs">
                            {formatCad(CONSULTATION.pricePerSessionCents * h)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <label
                    htmlFor="c-topic"
                    className="text-xs font-semibold uppercase tracking-wide text-text-secondary"
                  >
                    What do you want to work on?
                  </label>
                  <select
                    id="c-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className={cn(field, "mt-2 h-11")}
                  >
                    <option value="">Choose one</option>
                    {CONSULTATION.topics.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="c-times"
                    className="text-xs font-semibold uppercase tracking-wide text-text-secondary"
                  >
                    Days &amp; times that work for you
                  </label>
                  <input
                    id="c-times"
                    value={times}
                    onChange={(e) => setTimes(e.target.value)}
                    maxLength={300}
                    placeholder="e.g. Weekday evenings after 6, or Sat afternoon"
                    className={cn(field, "mt-2 h-11")}
                  />
                </div>
                <div>
                  <label
                    htmlFor="c-notes"
                    className="text-xs font-semibold uppercase tracking-wide text-text-secondary"
                  >
                    Anything we should know?{" "}
                    <span className="font-normal normal-case">(optional)</span>
                  </label>
                  <textarea
                    id="c-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    maxLength={450}
                    rows={3}
                    placeholder="Your event or release, links, your budget..."
                    className={cn(field, "mt-2")}
                  />
                </div>
                {error && <p className="text-sm text-red-400">{error}</p>}
                <Button
                  type="submit"
                  variant="gold"
                  size="lg"
                  className="w-full"
                  disabled={busy !== null}
                >
                  <CalendarClock className="mr-2 h-4 w-4" aria-hidden="true" />
                  {busy
                    ? "Opening secure checkout..."
                    : `Book & Pay ${formatCad(CONSULTATION.pricePerSessionCents * sessions)}`}
                </Button>
                <p className="text-center text-xs text-text-secondary">
                  Rather talk first? Use the inquiry form below. No payment
                  needed.
                </p>
              </form>
            )}
          </Card>
        </div>

        {products.length > 0 && (
          <div id="shop" className="mt-20 scroll-mt-24">
            <p className="section-label-gold">Digital Downloads</p>
            <h3 className="mt-3 font-display text-3xl uppercase text-white">
              Guides &amp; Templates
            </h3>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <Card key={p.slug} className="flex flex-col p-6">
                  <FileDown
                    className="h-6 w-6 text-gold-500"
                    aria-hidden="true"
                  />
                  <p className="mt-3 font-display text-2xl uppercase text-white">
                    {p.name}
                  </p>
                  <p className="mt-1 text-xs uppercase tracking-wide text-text-secondary">
                    PDF · {p.pages} pages
                  </p>
                  <p className="mt-3 flex-1 text-sm text-text-secondary">
                    {p.description}
                  </p>
                  <Button
                    variant="gold"
                    className="mt-5 w-full"
                    disabled={busy !== null}
                    onClick={async () => {
                      setBusy(p.slug);
                      const err = await startCheckout({
                        kind: "product",
                        slug: p.slug,
                      });
                      if (err) {
                        setError(err);
                        setBusy(null);
                      }
                    }}
                  >
                    {busy === p.slug
                      ? "Opening checkout..."
                      : `Buy · ${formatCad(p.priceCents!)}`}
                  </Button>
                </Card>
              ))}
            </div>
          </div>
        )}
      </Container>
    </section>
  );
}
