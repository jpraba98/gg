"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FileDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/**
 * /tools — the three free tools (built as standalone pages in public/tools/)
 * shown under the site's own nav, with gold tabs and #event / #streams / #check
 * deep links. Each tool's "FULL BREAKDOWN (PDF)" button asks this page for
 * permission (postMessage {dr6:"pdf"}); members get it straight away, everyone
 * else is asked to sign up free or log in with the site's real accounts.
 */
const TOOLS = [
  { key: "event", label: "Event Profit", hint: "Will your event make money?", src: "/tools/event-profit.html" },
  { key: "streams", label: "Stream Royalties", hint: "What do your streams pay?", src: "/tools/stream-royalties.html" },
  { key: "check", label: "Artist Check", hint: "Are you ready to drop?", src: "/tools/artist-check.html" },
] as const;
type ToolKey = (typeof TOOLS)[number]["key"];

const isToolKey = (k: string): k is ToolKey => TOOLS.some((t) => t.key === k);

export function ToolsHub() {
  const [active, setActive] = useState<ToolKey>("event");
  // Frames load the first time their tab is opened, then stay mounted so
  // switching tabs keeps each tool's numbers.
  const [loaded, setLoaded] = useState<Set<ToolKey>>(new Set());
  const [gateFor, setGateFor] = useState<ToolKey | null>(null);
  const member = useRef<{ name: string } | null | undefined>(undefined);
  const frames = useRef<Partial<Record<ToolKey, HTMLIFrameElement | null>>>({});
  const saveTimers = useRef<Partial<Record<ToolKey, ReturnType<typeof setTimeout>>>>({});
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  const open = useCallback((key: ToolKey, updateHash = true) => {
    setActive(key);
    setLoaded((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
    if (updateHash && window.location.hash !== `#${key}`) {
      window.history.replaceState(null, "", `#${key}`);
    }
  }, []);

  // Deep links: /tools#event, /tools#streams, /tools#check
  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.slice(1);
      open(isToolKey(h) ? h : "event", false);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [open]);

  // Who's signed in (null = visitor). Name goes on the PDF header.
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      member.current = null;
      return;
    }
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        member.current = null;
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .maybeSingle();
      member.current = {
        name: profile?.display_name || (user.user_metadata?.display_name as string) || "",
      };
    })();
  }, []);

  // Messages from the tools: PDF requests, and results to save for members
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== window.location.origin) return;
      const key = TOOLS.find((t) => frames.current[t.key]?.contentWindow === e.source)?.key;
      if (!key) return;

      if (e.data?.dr6 === "result") {
        // Members only; wait until they stop typing/dragging, then save the latest.
        if (!member.current || e.data.tool !== key || typeof e.data.data !== "object") return;
        clearTimeout(saveTimers.current[key]);
        saveTimers.current[key] = setTimeout(async () => {
          const res = await fetch("/api/tool-results", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tool: key, data: e.data.data }),
          }).catch(() => null);
          if (res?.ok) setSavedAt(new Date());
        }, 2500);
        return;
      }

      if (e.data?.dr6 !== "pdf") return;
      if (member.current) {
        frames.current[key]?.contentWindow?.postMessage(
          { dr6: "print", name: member.current.name },
          window.location.origin,
        );
      } else {
        setGateFor(key);
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const back = encodeURIComponent(`/tools#${gateFor ?? active}`);

  return (
    <div className="flex h-[calc(100dvh-5rem)] flex-col">
      <h1 className="sr-only">Free Tools: Event Profit Calculator, Stream Royalties Calculator and Artist Readiness Check</h1>
      <div className="border-b border-border bg-obsidian">
        <div className="container-drip flex items-end gap-4 pt-3">
          <div className="hidden shrink-0 pb-3 md:block">
            <p className="section-label-gold">Free Tools</p>
            <p className="mt-0.5 text-xs text-text-secondary">
              {savedAt ? (
                <>
                  Results saved to your{" "}
                  <Link href="/dashboard#tools" className="text-gold-500 hover:underline">
                    dashboard
                  </Link>
                </>
              ) : (
                "Free to use. No login needed."
              )}
            </p>
          </div>
          <div role="tablist" aria-label="Tools" className="flex flex-1 gap-1.5 md:justify-end">
            {TOOLS.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={active === t.key}
                aria-controls={`tool-${t.key}`}
                onClick={() => open(t.key)}
                className={cn(
                  "flex-1 rounded-t-lg border border-b-0 px-2 py-2.5 text-left transition-colors md:min-w-[170px] md:flex-none md:px-4",
                  active === t.key
                    ? "border-gold-500 bg-surface text-gold-500 shadow-[inset_0_3px_0_theme(colors.gold.500)]"
                    : "border-border text-text-secondary hover:border-gold-500/50 hover:text-white",
                )}
              >
                <span className="block text-[11px] font-bold uppercase tracking-widest sm:text-xs">{t.label}</span>
                <span
                  className={cn(
                    "mt-0.5 hidden text-[11px] sm:block",
                    active === t.key ? "text-white" : "text-text-secondary",
                  )}
                >
                  {t.hint}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="relative flex-1 bg-[#0a0a0a]">
        {TOOLS.map((t) =>
          loaded.has(t.key) ? (
            <iframe
              key={t.key}
              id={`tool-${t.key}`}
              ref={(el) => {
                frames.current[t.key] = el;
              }}
              src={t.src}
              title={t.label}
              className={cn("absolute inset-0 h-full w-full border-0", active === t.key ? "block" : "hidden")}
            />
          ) : null,
        )}
      </div>

      <Dialog open={gateFor !== null} onOpenChange={(o) => !o && setGateFor(null)}>
        <DialogContent className="border-gold-500/60">
          <DialogHeader>
            <p className="section-label-gold">Free Members</p>
            <DialogTitle className="font-display text-3xl uppercase">
              Get your <span className="text-gold-500">full breakdown</span>
            </DialogTitle>
            <DialogDescription>
              The tools are free to use. Create a free account to download your full breakdown as a
              PDF. You&apos;ll come straight back here and your numbers will still be in.
            </DialogDescription>
          </DialogHeader>
          <ul className="space-y-1.5 text-sm text-white">
            <li className="flex gap-2"><FileDown className="mt-0.5 h-4 w-4 text-gold-500" aria-hidden="true" />Full PDF breakdown from every tool</li>
            <li className="flex gap-2"><FileDown className="mt-0.5 h-4 w-4 text-gold-500" aria-hidden="true" />First access to new tools, templates and drops</li>
          </ul>
          <div className="mt-2 space-y-3">
            <Button asChild variant="gold" className="w-full">
              <Link href={`/signup?next=${back}`}>Sign Up Free</Link>
            </Button>
            <p className="text-center text-sm text-text-secondary">
              Already a member?{" "}
              <Link href={`/login?next=${back}`} className="font-semibold text-gold-500 hover:underline">
                Log in
              </Link>
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
