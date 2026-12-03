import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerUser } from "@/lib/supabase/server";

type Params = { params: Promise<{ id: string }> };

const BodySchema = z.object({
  pages: z
    .array(
      z.object({
        pageIndex: z.number().int().nonnegative(),
        kind: z.enum(["marksheet", "question"]),
        storagePath: z.string().max(500),
        llmStoragePath: z.string().max(500),
        width: z.number().int().positive().optional(),
        height: z.number().int().positive().optional(),
      }),
    )
    .min(1)
    .max(200),
});

export async function POST(request: Request, { params }: Params) {
  const { supabase, user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const { id } = await params;
  const { data: evaluation } = await supabase
    .from("evaluations")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!evaluation) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Evaluation not found." } }, { status: 404 });
  }
  const parsed = BodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "INVALID", message: "Invalid page list." } }, { status: 400 });
  }
  const prefix = `users/${user.id}/${id}/`;
  if (parsed.data.pages.some((p) => !p.storagePath.startsWith(prefix) || !p.llmStoragePath.startsWith(prefix))) {
    return NextResponse.json({ error: { code: "INVALID_PATH", message: "Invalid page path." } }, { status: 400 });
  }

  const rows = parsed.data.pages.map((p) => ({
    evaluation_id: id,
    page_index: p.pageIndex,
    kind: p.kind,
    storage_path: p.storagePath,
    llm_storage_path: p.llmStoragePath,
    width: p.width ?? null,
    height: p.height ?? null,
  }));
  const { error } = await supabase.from("evaluation_pages").upsert(rows, {
    onConflict: "evaluation_id,kind,page_index",
  });
  if (error) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
