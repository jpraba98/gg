import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/shared/container";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page Not Found" };

export default function NotFound() {
  return (
    <section className="py-32">
      <Container className="max-w-xl text-center">
        <p className="section-label-gold">404</p>
        <h1 className="mt-3 font-display text-5xl uppercase text-white sm:text-6xl">
          Wrong <span className="text-gold-500">Exit</span>
        </h1>
        <p className="mt-4 text-text-secondary">That page doesn&apos;t exist or it moved. Head back and find your way around the 6ix.</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild variant="gold">
            <Link href="/">Back Home</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/events">See Events</Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
