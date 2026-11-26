import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

const TOOLS = new Set(["event", "streams", "check"]);

/** Save a signed-in member's latest result from a tool (one row per tool). */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  if (!supabase) return NextResponse.json({ saved: false }, { status: 503 });
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ saved: false }, { status: 401 });

  const { tool, data } = (await req.json().catch(() => ({}))) as { tool?: string; data?: unknown };
  if (!tool || !TOOLS.has(tool) || !data || typeof data !== "object") {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const json = JSON.stringify(data);
  if (json.length > 4000) return NextResponse.json({ error: "Too large" }, { status: 413 });

  const { error } = await supabase
    .from("tool_results")
    .upsert({ user_id: user.id, tool, data: JSON.parse(json), updated_at: new Date().toISOString() });
  if (error) {
    console.error("tool_results upsert failed:", error.message);
    return NextResponse.json({ saved: false }, { status: 500 });
  }
  return NextResponse.json({ saved: true });
}
