import { Resend } from "resend";

const FROM = () => process.env.RESEND_FROM_EMAIL ?? "TheDripRoom6ix <onboarding@resend.dev>";

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * Black-and-gold email layout. `paragraphs` are plain text (escaped);
 * `cta` adds one gold button.
 */
export function brandedEmail({
  heading,
  paragraphs,
  cta,
  footnote,
}: {
  heading: string;
  paragraphs: string[];
  cta?: { label: string; url: string };
  footnote?: string;
}) {
  const body = paragraphs
    .map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#d8d2c4">${esc(p)}</p>`)
    .join("");
  const button = cta
    ? `<p style="margin:22px 0 6px"><a href="${cta.url}" style="display:inline-block;background:#d4a73a;color:#0a0a0a;font-weight:700;font-size:13px;letter-spacing:2px;text-decoration:none;padding:14px 22px;border-radius:999px">${esc(cta.label.toUpperCase())}</a></p>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#0a0a0a;font-family:Inter,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#141210;border:1px solid #d4a73a;border-radius:14px">
<tr><td style="padding:28px 28px 8px">
<p style="margin:0;font-size:11px;letter-spacing:4px;font-weight:700;color:#d4a73a">THEDRIPROOM6IX</p>
<h1 style="margin:10px 0 18px;font-size:28px;line-height:1.15;color:#ffffff;font-weight:800">${esc(heading)}</h1>
${body}${button}
</td></tr>
<tr><td style="padding:18px 28px 26px;border-top:1px solid #2e2718">
<p style="margin:0;font-size:12px;line-height:1.6;color:#8a8170">${footnote ? esc(footnote) + "<br>" : ""}TheDripRoom6ix · Toronto · <a href="https://thedriproom6ix.com" style="color:#d4a73a">thedriproom6ix.com</a> · @thedriproom6ix</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = [heading, "", ...paragraphs, ...(cta ? ["", `${cta.label}: ${cta.url}`] : []), "", "TheDripRoom6ix · thedriproom6ix.com"].join("\n");
  return { html, text };
}

/** Send one email to anyone (buyers, new members). Returns false on failure. */
export async function sendEmail({
  to,
  subject,
  html,
  text,
  replyTo,
}: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log(`RESEND_API_KEY not set — would email ${to}: ${subject}`);
    return false;
  }
  try {
    const { error } = await new Resend(apiKey).emails.send({ from: FROM(), to, subject, html, text, replyTo });
    if (error) {
      console.error("Resend rejected email to", to, error);
      return false;
    }
    return true;
  } catch (error) {
    console.error("Email send failed:", error);
    return false;
  }
}
