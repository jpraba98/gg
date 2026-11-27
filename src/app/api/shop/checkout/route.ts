import { NextRequest, NextResponse } from "next/server";

import { CONSULTATION, findProduct, sessionLength } from "@/data/shop";
import { findCustomer, getStripe } from "@/lib/stripe";
import { getCurrentProfile } from "@/lib/supabase/profile";

/**
 * One-time card payments: consultation hours or a PDF.
 * Body: { kind: "consultation", hours, topic, times, notes }
 *    or { kind: "product", slug }
 */
export async function POST(req: NextRequest) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ error: "Card payments aren't set up yet. Use the inquiry form for now." }, { status: 503 });
  }
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Create a free account first.", needsAccount: true }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const origin = req.nextUrl.origin;
  const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

  let line: { name: string; description?: string; unitAmount: number; quantity: number };
  let metadata: Record<string, string>;

  if (body.kind === "consultation") {
    // Number of back-to-back 30-minute sessions (body.sessions; body.hours kept for old clients).
    const sessions = Math.min(CONSULTATION.maxSessions, Math.max(1, Math.round(Number(body.sessions ?? body.hours) || 1)));
    const topic = clip(body.topic, 80);
    const times = clip(body.times, 300);
    if (!topic || !times) {
      return NextResponse.json({ error: "Pick a topic and give us a few times that work for you." }, { status: 400 });
    }
    line = {
      name: `Consultation · ${sessionLength(sessions)}`,
      description: topic,
      unitAmount: CONSULTATION.pricePerSessionCents,
      quantity: sessions,
    };
    metadata = {
      kind: "consultation",
      item: "consultation",
      quantity: String(sessions),
      topic,
      times,
      notes: clip(body.notes, 450),
    };
  } else if (body.kind === "product") {
    const product = findProduct(clip(body.slug, 60));
    if (!product || !product.available || product.priceCents == null) {
      return NextResponse.json({ error: "That product isn't available yet." }, { status: 400 });
    }
    line = { name: product.name, description: `PDF · ${product.pages ?? ""} pages`.trim(), unitAmount: product.priceCents, quantity: 1 };
    metadata = { kind: "product", item: product.slug, quantity: "1" };
  } else {
    return NextResponse.json({ error: "Unknown item." }, { status: 400 });
  }

  try {
    const customer = await findCustomer(stripe, profile.id, { email: profile.email, name: profile.displayName });
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer: customer!.id,
      client_reference_id: profile.id,
      line_items: [
        {
          quantity: line.quantity,
          price_data: {
            currency: "cad",
            unit_amount: line.unitAmount,
            product_data: { name: line.name, ...(line.description ? { description: line.description } : {}) },
          },
        },
      ],
      metadata: { ...metadata, supabase_user_id: profile.id },
      payment_intent_data: { metadata: { ...metadata, supabase_user_id: profile.id } },
      invoice_creation: { enabled: true },
      allow_promotion_codes: true,
      success_url: `${origin}/dashboard?purchase=success`,
      cancel_url: metadata.kind === "consultation" ? `${origin}/services#consultation` : `${origin}/services#shop`,
    });
    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Shop checkout error:", error);
    return NextResponse.json({ error: "Couldn't start checkout. Try again in a minute." }, { status: 502 });
  }
}
