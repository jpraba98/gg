import { NextRequest, NextResponse } from "next/server";

import { sessionLength } from "@/data/shop";
import { brandedEmail, sendEmail } from "@/lib/email";
import { getCurrentProfile } from "@/lib/supabase/profile";
import { createClient } from "@/lib/supabase/server";

const STATUSES = new Set(["paid", "scheduled", "completed", "refunded"]);

/**
 * Staff update an order: { id, status, scheduledFor?, meetVia?, note? }.
 * Setting "scheduled" emails the member their confirmed time.
 */
export async function POST(req: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile || (profile.role !== "staff" && profile.role !== "admin")) {
    return NextResponse.json({ error: "Staff only" }, { status: 403 });
  }
  const supabase = createClient();
  if (!supabase) return NextResponse.json({ error: "Not available" }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = String(body.id ?? "");
  const status = String(body.status ?? "");
  if (!id || !STATUSES.has(status)) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  const { data: order, error: readError } = await supabase.from("purchases").select("*").eq("id", id).single();
  if (readError || !order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  const scheduledFor = body.scheduledFor ? String(body.scheduledFor) : null; // ISO string
  const meetVia = String(body.meetVia ?? "").trim().slice(0, 200);
  const note = String(body.note ?? "").trim().slice(0, 500);
  if (status === "scheduled" && (!scheduledFor || Number.isNaN(Date.parse(scheduledFor)))) {
    return NextResponse.json({ error: "Pick the date and time first." }, { status: 400 });
  }

  const details = {
    ...(order.details ?? {}),
    ...(status === "scheduled" ? { scheduled_for: scheduledFor, meet_via: meetVia || null } : {}),
    ...(note ? { staff_note: note } : {}),
  };
  const { error } = await supabase.from("purchases").update({ status, details }).eq("id", id);
  if (error) {
    console.error("Order update failed:", error.message);
    return NextResponse.json({ error: "Couldn't save. Try again." }, { status: 500 });
  }

  let emailed = false;
  if (status === "scheduled" && order.email && body.notify !== false) {
    const when = new Date(scheduledFor!).toLocaleString("en-CA", {
      timeZone: "America/Toronto",
      weekday: "long",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
    const msg = brandedEmail({
      heading: "Your consultation time is locked",
      paragraphs: [
        `See you ${when} (Toronto time) for your ${sessionLength(order.quantity)} consultation.`,
        meetVia ? `Where: ${meetVia}` : "We'll send the call link before we start.",
        ...(note ? [note] : []),
        "Bring your numbers, your links and your questions.",
      ],
      cta: { label: "View in your dashboard", url: "https://thedriproom6ix.com/dashboard#purchases" },
      footnote: "Need to move it? Just reply to this email.",
    });
    emailed = await sendEmail({
      to: order.email,
      subject: `Confirmed: your consultation on ${when}`,
      ...msg,
      replyTo: process.env.CONTACT_EMAIL,
    });
  }
  return NextResponse.json({ saved: true, emailed });
}
