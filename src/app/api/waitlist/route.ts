import { NextRequest, NextResponse } from "next/server";

import { brandedEmail, sendEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const LISTS: Record<string, string> = { "love-in-the-6ix-s3": "Love in the 6ix Season 3" };

/** Join an event waitlist. Body: { list?, email, name?, consent, source? } */
export async function POST(req: NextRequest) {
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Not available right now." }, { status: 503 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const list = String(body.list ?? "love-in-the-6ix-s3");
  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 200);
  const name = String(body.name ?? "").trim().slice(0, 80) || null;
  const consent = body.consent === true;
  // Hidden field humans never fill in.
  if (body.website) return NextResponse.json({ joined: true });

  if (!LISTS[list]) return NextResponse.json({ error: "Unknown list." }, { status: 400 });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "Add a valid email." }, { status: 400 });
  }
  if (!consent) {
    return NextResponse.json({ error: "Tick the box so we're allowed to email you the drop." }, { status: 400 });
  }

  const supabase = createClient();
  const userId = supabase ? (await supabase.auth.getUser()).data.user?.id ?? null : null;

  const { data, error } = await admin
    .from("waitlist")
    .upsert(
      { list, email, name, consent, user_id: userId, source: String(body.source ?? "").slice(0, 40) || null },
      { onConflict: "list,email", ignoreDuplicates: true },
    )
    .select("id");
  if (error) {
    console.error("Waitlist insert failed:", error.message);
    return NextResponse.json({ error: "Couldn't add you right now. Try again in a minute." }, { status: 500 });
  }

  // Only confirm by email the first time someone joins.
  if (data?.length) {
    const msg = brandedEmail({
      heading: "You're on the list.",
      paragraphs: [
        `${name ? name.split(" ")[0] + ", you're" : "You're"} on the ${LISTS[list]} waitlist.`,
        "When the date, venue and tickets drop, you hear first, before we post it anywhere. Early tickets go fast.",
      ],
      cta: { label: "Follow @thedriproom6ix", url: "https://instagram.com/thedriproom6ix" },
      footnote: `You joined the ${LISTS[list]} waitlist at thedriproom6ix.com. Reply "remove" any time to come off it.`,
    });
    await sendEmail({ to: email, subject: `You're on the ${LISTS[list]} list`, ...msg, replyTo: process.env.CONTACT_EMAIL });
  }
  return NextResponse.json({ joined: true });
}
