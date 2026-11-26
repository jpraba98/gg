import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Container } from "@/components/shared/container";

/** Homepage call-out for the free Artist Check on /tools. */
export function ArtistCheckBanner() {
  return (
    <section className="border-b border-border bg-surface py-8">
      <Container>
        <Link
          href="/tools#check"
          className="group flex flex-col items-start justify-between gap-4 rounded-2xl border border-gold-500/40 bg-gradient-to-r from-gold-500/10 via-transparent to-transparent px-6 py-5 transition-colors hover:border-gold-500 sm:flex-row sm:items-center"
        >
          <div>
            <p className="section-label-gold">Free Artist Check</p>
            <p className="mt-2 font-display text-2xl uppercase text-white sm:text-3xl">
              Are you <span className="text-gold-500">ready to drop?</span>
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              15 questions. 3 minutes. Get your readiness score and what to fix before you release.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-gold-500 px-5 py-2.5 text-sm font-semibold uppercase tracking-wide text-obsidian transition-transform group-hover:translate-x-0.5">
            Take the free Artist Check
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>
      </Container>
    </section>
  );
}
