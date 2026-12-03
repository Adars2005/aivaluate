import { NextResponse } from "next/server";
import { getServerUser } from "@/lib/supabase/server";

export async function GET() {
  const { supabase, user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from("llm_usage")
    .select("model,total_tokens,cost_usd,created_at")
    .eq("user_id", user.id)
    .gte("created_at", since.toISOString())
    .order("created_at", { ascending: false });
  if (error) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  }
  return NextResponse.json({
    callsToday: data?.length ?? 0,
    dailyLimit: Number(process.env.OPENROUTER_DAILY_LIMIT ?? 50),
    costUsdToday: (data ?? []).reduce((sum, row) => sum + Number(row.cost_usd ?? 0), 0),
    recent: data ?? [],
  });
}
