import { NextResponse } from "next/server";
import { z } from "zod";
import { createServiceClient, getServerUser } from "@/lib/supabase/server";

const BodySchema = z.object({
  evaluationId: z.string().uuid(),
  files: z
    .array(
      z.object({
        path: z.string().min(1).max(500),
        contentType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
        size: z.number().int().nonnegative().max(100 * 1024 * 1024),
      }),
    )
    .min(1)
    .max(200),
});

export async function POST(request: Request) {
  const { supabase, user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const parsed = BodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "INVALID", message: "Invalid upload request." } }, { status: 400 });
  }

  // Ownership is checked before minting any credential, even with service role.
  const { data: evaluation } = await supabase
    .from("evaluations")
    .select("id")
    .eq("id", parsed.data.evaluationId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!evaluation) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Draft not found." } }, { status: 404 });
  }

  const allowedPrefix = `users/${user.id}/${parsed.data.evaluationId}/`;
  const service = createServiceClient();
  const signed: Array<{ path: string; signedUrl: string; token: string }> = [];

  for (const file of parsed.data.files) {
    if (!file.path.startsWith(allowedPrefix) || file.path.includes("..")) {
      return NextResponse.json({ error: { code: "INVALID_PATH", message: "Invalid storage path." } }, { status: 400 });
    }
    const { data, error } = await service.storage
      .from("marksheets")
      .createSignedUploadUrl(file.path, { upsert: true });
    if (error || !data) {
      return NextResponse.json(
        { error: { code: "SIGN_FAILED", message: error?.message ?? "Could not sign upload." } },
        { status: 500 },
      );
    }
    signed.push({ path: data.path, signedUrl: data.signedUrl, token: data.token });
  }

  return NextResponse.json({ files: signed });
}
