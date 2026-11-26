import { NextRequest, NextResponse } from "next/server";

import { findProduct } from "@/data/shop";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** /api/shop/download?item=<slug> → short-lived link to a PDF the member bought. */
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("item") ?? "";
  const product = findProduct(slug);
  const supabase = createClient();
  const admin = createAdminClient();
  if (!product || !supabase || !admin) {
    return NextResponse.json({ error: "Not available" }, { status: 404 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent("/dashboard")}`, req.url));
  }

  // RLS: members only see their own purchases.
  const { data: owned } = await supabase
    .from("purchases")
    .select("id")
    .eq("user_id", user.id)
    .eq("kind", "product")
    .eq("item", slug)
    .in("status", ["paid", "completed"])
    .limit(1);
  if (!owned?.length) {
    return NextResponse.json({ error: "You haven't bought this one yet." }, { status: 403 });
  }

  const { data, error } = await admin.storage
    .from("products")
    .createSignedUrl(`${slug}.pdf`, 120, { download: `${product.name.replace(/[^\w ]+/g, "")} - TheDripRoom6ix.pdf` });
  if (error || !data) {
    console.error("Signed URL failed for", slug, error?.message);
    return NextResponse.json({ error: "File isn't ready yet. We'll email it to you." }, { status: 503 });
  }
  return NextResponse.redirect(data.signedUrl);
}
