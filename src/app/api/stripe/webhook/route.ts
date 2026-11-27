import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";

import { findProduct, formatCad, sessionLength } from "@/data/shop";
import { brandedEmail, sendEmail } from "@/lib/email";
import { sendNotificationEmail } from "@/lib/notify";
import { bestTier, getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe → site. Whenever a subscription starts, changes, or ends, recompute
 * the member's tier from all of their live subscriptions and save it.
 */
export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const supabase = createAdminClient();
  if (!stripe || !secret || !supabase) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }

  const signature = req.headers.get("stripe-signature");
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature ?? "", secret);
  } catch (err) {
    console.error("Stripe webhook signature check failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    return handleOrder(event.data.object as Stripe.Checkout.Session, supabase);
  }

  if (!event.type.startsWith("customer.subscription.")) {
    return NextResponse.json({ received: true });
  }

  const subscription = event.data.object as Stripe.Subscription;
  const userId = subscription.metadata?.supabase_user_id;
  const customerId =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  if (!userId) {
    console.warn("Subscription without supabase_user_id metadata:", subscription.id);
    return NextResponse.json({ received: true });
  }

  const all = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 20 });
  const tier = bestTier(all.data);

  const { error } = await supabase.from("profiles").update({ membership_tier: tier }).eq("id", userId);
  if (error) {
    console.error("Failed to update membership tier:", error);
    // Non-2xx makes Stripe retry later.
    return NextResponse.json({ error: "Database update failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true, tier });
}

/**
 * One-time purchase finished (consultation hours or a PDF): record it, tell
 * JP, and confirm to the buyer. Subscriptions are handled above.
 */
async function handleOrder(
  session: Stripe.Checkout.Session,
  supabase: NonNullable<ReturnType<typeof createAdminClient>>,
) {
  const meta = session.metadata ?? {};
  if (session.mode !== "payment" || !meta.kind || session.payment_status !== "paid") {
    return NextResponse.json({ received: true });
  }

  const email = session.customer_details?.email ?? null;
  const name = session.customer_details?.name ?? "";
  const quantity = Number(meta.quantity) || 1;
  const amount = session.amount_total ?? 0;
  const details =
    meta.kind === "consultation" ? { topic: meta.topic, times: meta.times, notes: meta.notes } : {};

  const { data: inserted, error } = await supabase
    .from("purchases")
    .upsert(
      {
        user_id: meta.supabase_user_id || null,
        email,
        kind: meta.kind,
        item: meta.item,
        quantity,
        amount_cents: amount,
        currency: session.currency ?? "cad",
        status: "paid",
        details,
        stripe_session_id: session.id,
      },
      { onConflict: "stripe_session_id", ignoreDuplicates: true },
    )
    .select("id");
  if (error) {
    console.error("Failed to record purchase:", error.message);
    return NextResponse.json({ error: "Database insert failed" }, { status: 500 });
  }
  // Stripe can deliver the same event twice; only email on the first one.
  if (!inserted?.length) return NextResponse.json({ received: true, duplicate: true });

  const paid = formatCad(amount);
  if (meta.kind === "consultation") {
    await sendNotificationEmail({
      subject: `Paid consultation: ${sessionLength(quantity)} — ${name || email}`,
      replyTo: email ?? undefined,
      lines: [
        `Name: ${name}`,
        `Email: ${email}`,
        `Length: ${sessionLength(quantity)}`,
        `Paid: ${paid} CAD`,
        `Topic: ${meta.topic}`,
        `Times that work: ${meta.times}`,
        `Notes: ${meta.notes || "—"}`,
        "",
        "Reply to this email to lock in the time.",
      ],
    });
    if (email) {
      const msg = brandedEmail({
        heading: "Your consultation is booked",
        paragraphs: [
          `${name ? name.split(" ")[0] + ", you're" : "You're"} locked in for a ${sessionLength(quantity)} consultation (${paid} CAD). Topic: ${meta.topic}.`,
          `You told us these times work: ${meta.times}. We'll email you within 24 hours to confirm the exact time and how we'll meet.`,
          "Bring your numbers, your links and your questions. The more we can see, the more we get done.",
        ],
        cta: { label: "View in your dashboard", url: "https://thedriproom6ix.com/dashboard" },
        footnote: "Need to change something? Just reply to this email.",
      });
      await sendEmail({ to: email, subject: "Your TheDripRoom6ix consultation is booked", ...msg, replyTo: process.env.CONTACT_EMAIL });
    }
  } else {
    const product = findProduct(meta.item);
    await sendNotificationEmail({
      subject: `PDF sale: ${product?.name ?? meta.item} — ${paid}`,
      replyTo: email ?? undefined,
      lines: [`Product: ${product?.name ?? meta.item}`, `Buyer: ${name} <${email}>`, `Paid: ${paid} CAD`],
    });
    if (email) {
      const msg = brandedEmail({
        heading: `${product?.name ?? "Your download"} is yours`,
        paragraphs: [
          `Thanks for the support. Your copy of ${product?.name ?? "the PDF"} is ready in your dashboard, under My Purchases.`,
          "You can download it again any time from there.",
        ],
        cta: { label: "Download now", url: "https://thedriproom6ix.com/dashboard#purchases" },
      });
      await sendEmail({ to: email, subject: `Your ${product?.name ?? "download"} from TheDripRoom6ix`, ...msg, replyTo: process.env.CONTACT_EMAIL });
    }
  }
  return NextResponse.json({ received: true });
}

