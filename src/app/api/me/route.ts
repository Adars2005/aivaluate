import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerUser } from "@/lib/supabase/server";

export async function GET() {
  const { supabase, user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, school, consent_accepted_at")
    .eq("id", user.id)
    .maybeSingle();

  return NextResponse.json({
    profile: {
      email: user.email ?? "",
      displayName: profile?.display_name ?? user.email?.split("@")[0] ?? "Teacher",
      school: profile?.school ?? "",
      consentAcceptedAt: profile?.consent_accepted_at ?? null,
    },
  });
}

const PatchSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  school: z.string().trim().max(120).optional(),
  consent: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const { supabase, user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const parsed = PatchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "INVALID", message: "Invalid profile update." } }, { status: 400 });
  }

  const patch: Record<string, unknown> = { id: user.id };
  if (parsed.data.displayName !== undefined) patch.display_name = parsed.data.displayName;
  if (parsed.data.school !== undefined) patch.school = parsed.data.school;
  if (parsed.data.consent) patch.consent_accepted_at = new Date().toISOString();

  const { error } = await supabase.from("profiles").upsert(patch, { onConflict: "id" });
  if (error) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
