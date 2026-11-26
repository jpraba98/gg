import type { User } from "@supabase/supabase-js";

import { brandedEmail, sendEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Sends the welcome email once per account (first confirmed sign-in) and
 * marks it sent in the user's metadata. Promo lines only go to people who
 * ticked the email opt-in at sign-up (CASL).
 */
export async function sendWelcomeOnce(user: User) {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  if (meta.welcome_sent || !user.email) return;
  const admin = createAdminClient();
  if (!admin) return;

  // Claim the flag first so a double-click on the link can't send two.
  const { error } = await admin.auth.admin.updateUserById(user.id, {
    user_metadata: { ...meta, welcome_sent: new Date().toISOString() },
  });
  if (error) {
    console.error("Couldn't mark welcome as sent:", error.message);
    return;
  }

  const first = String(meta.display_name ?? "").split(" ")[0];
  const optedIn = Boolean(meta.marketing_opt_in);
  const role = String(meta.role ?? "");
  const cameFromTools = String(meta.signup_source ?? "").startsWith("/tools");

  const paragraphs = [
    `${first ? first + ", welcome" : "Welcome"} to TheDripRoom6ix. Your free account is live.`,
    cameFromTools
      ? "Your full breakdown is unlocked. Head back to the tool and tap FULL BREAKDOWN (PDF) any time; your latest results are also saved to your dashboard."
      : "You can now comment and like on the blog, apply for team roles, and download full breakdowns from our free tools.",
    "Free tools: Event Profit Calculator, Stream Royalties Calculator and the Artist Check, all at thedriproom6ix.com/tools.",
  ];
  if (optedIn) {
    paragraphs.push(
      role === "Artist"
        ? "Dropping soon? Book a 1-hour consultation ($50/hr) and we'll map your rollout together."
        : role.startsWith("Promoter")
          ? "Planning a night? Book a 1-hour consultation ($50/hr) and we'll run your numbers and your venue deal together."
          : "Want a plan built around you? Book a 1-hour consultation ($50/hr) any time.",
    );
  }
  const msg = brandedEmail({
    heading: "You're in.",
    paragraphs,
    cta: optedIn
      ? { label: "Book a consultation", url: "https://thedriproom6ix.com/services#consultation" }
      : { label: "Open the free tools", url: "https://thedriproom6ix.com/tools" },
    footnote: "You're getting this because you just created a TheDripRoom6ix account.",
  });
  await sendEmail({ to: user.email, subject: "Welcome to TheDripRoom6ix", ...msg, replyTo: process.env.CONTACT_EMAIL });
}
