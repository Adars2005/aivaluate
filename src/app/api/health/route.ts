import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { resolveModel } from "@/lib/openrouter/client";

/** Public health probe. Reads no user data and makes no LLM request. */
export async function GET() {
  const checks: Record<string, "ok" | "misconfigured" | "unreachable"> = {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ? "ok" : "misconfigured",
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? "ok" : "misconfigured",
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ? "ok" : "misconfigured",
    openRouterKey: process.env.OPENROUTER_API_KEY ? "ok" : "misconfigured",
    database: "unreachable",
    modelCatalog: "unreachable",
  };

  if (checks.supabaseUrl === "ok" && checks.supabaseAnonKey === "ok") {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.from("profiles").select("id").limit(1);
      checks.database = error ? "unreachable" : "ok";
    } catch {
      checks.database = "unreachable";
    }
  }
  if (checks.openRouterKey === "ok") {
    const model = await resolveModel();
    checks.modelCatalog = model ? "ok" : "unreachable";
  }

  const healthy = Object.values(checks).every((v) => v === "ok");
  return NextResponse.json({ ok: healthy, checks, model: process.env.OPENROUTER_MODEL ?? null }, { status: healthy ? 200 : 503 });
}
