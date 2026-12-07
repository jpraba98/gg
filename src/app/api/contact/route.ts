import { NextRequest, NextResponse } from "next/server";

import { contactSchema } from "@/lib/schemas";
import { sendNotificationEmail } from "@/lib/notify";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Checks the Cloudflare Turnstile token with Cloudflare. Returns null when it
 * passes, otherwise the response to send back (no email goes out).
 * Until TURNSTILE_SECRET_KEY is set in Vercel the check is skipped, so the
 * form keeps working while the keys are being added.
 */
async function checkTurnstile(token: unknown, req: NextRequest): Promise<NextResponse | null> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    console.warn("TURNSTILE_SECRET_KEY is not set; skipping bot check on /api/contact");
    return null;
  }
  if (typeof token !== "string" || !token) {
    return NextResponse.json({ error: "Verification required" }, { status: 403 });
  }

  const form = new URLSearchParams({ secret, response: token });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (ip) form.set("remoteip", ip);

  try {
    const res = await fetch(SITEVERIFY_URL, { method: "POST", body: form, signal: AbortSignal.timeout(8000) });
    const result = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (result.success === true) return null;
    console.warn("Turnstile rejected a /api/contact submission:", result["error-codes"] ?? []);
    return NextResponse.json({ error: "Verification failed" }, { status: 403 });
  } catch {
    console.error("Turnstile verification request failed");
    return NextResponse.json({ error: "Verification unavailable, please try again" }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }

  const blocked = await checkTurnstile(body?.turnstileToken, req);
  if (blocked) return blocked;

  const parsed = contactSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid submission", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const subject = `New Booking Inquiry — ${data.serviceInterest}`;
  const lines = [
    `Name: ${data.fullName}`,
    `Email: ${data.email}`,
    `Phone: ${data.phone}`,
    `Service: ${data.serviceInterest}`,
    `Budget: ${data.budgetRange}`,
    `Message: ${data.message}`,
  ];

  const result = await sendNotificationEmail({ subject, lines, replyTo: data.email });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
