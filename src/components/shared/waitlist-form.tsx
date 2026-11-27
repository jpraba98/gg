"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Email waitlist for the next event (Love in the 6ix S3 by default). */
export function WaitlistForm({
  list = "love-in-the-6ix-s3",
  source,
  className,
}: {
  list?: string;
  source: string;
  className?: string;
}) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError("Add a valid email.");
    if (!consent) return setError("Tick the box so we're allowed to email you the drop.");
    setState("busy");
    const res = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ list, email, name, consent, source, website: trap }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      setState("idle");
      return setError(data.error ?? "Couldn't add you right now. Try again in a minute.");
    }
    setState("done");
  }

  if (state === "done") {
    return (
      <p className={cn("flex items-center gap-2 text-sm font-semibold text-gold-400", className)}>
        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        You&apos;re on the list. Check your inbox. You&apos;ll hear first when tickets drop.
      </p>
    );
  }

  const input =
    "h-11 w-full rounded-full border border-gold-500/40 bg-obsidian/60 px-4 text-sm text-white placeholder:text-text-secondary/70 focus-visible:border-gold-500 focus-visible:outline-none";

  return (
    <form onSubmit={submit} className={cn("w-full space-y-2.5", className)} noValidate>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={`wl-name-${source}`}>First name</label>
        <input
          id={`wl-name-${source}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="First name"
          autoComplete="given-name"
          className={cn(input, "sm:max-w-[160px]")}
        />
        <label className="sr-only" htmlFor={`wl-email-${source}`}>Email</label>
        <input
          id={`wl-email-${source}`}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email"
          autoComplete="email"
          required
          className={input}
        />
        <Button type="submit" variant="gold" className="h-11 shrink-0" disabled={state === "busy"}>
          {state === "busy" ? "Adding you..." : "Get Notified"}
        </Button>
      </div>
      {/* Spam trap: hidden from people */}
      <input
        tabIndex={-1}
        autoComplete="off"
        value={trap}
        onChange={(e) => setTrap(e.target.value)}
        className="hidden"
        aria-hidden="true"
      />
      <label className="flex items-start gap-2 text-xs leading-relaxed text-text-secondary">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#D4AF37]"
        />
        Email me when tickets drop and with updates about this event. Unsubscribe anytime.
      </label>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </form>
  );
}
