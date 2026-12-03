import { NextResponse } from "next/server";
import { z } from "zod";
import { createServiceClient, getServerUser } from "@/lib/supabase/server";
import type { EvaluationDetail, SignedPage } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

const ttl = Math.max(60, Number(process.env.SIGNED_URL_TTL_SECONDS ?? 3600));

async function ownedEvaluation(supabase: Awaited<ReturnType<typeof getServerUser>>["supabase"], id: string, userId: string) {
  const { data } = await supabase
    .from("evaluations")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  return data ?? null;
}

/** Read path: cached JSONB + short-lived signed URLs. NO LLM CALL HERE. */
export async function GET(_request: Request, { params }: Params) {
  const { supabase, user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const { id } = await params;
  const row = await ownedEvaluation(supabase, id, user.id);
  if (!row) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Evaluation not found." } }, { status: 404 });
  }

  const { data: pageRows } = await supabase
    .from("evaluation_pages")
    .select("page_index,kind,storage_path")
    .eq("evaluation_id", id)
    .order("page_index", { ascending: true });

  const service = createServiceClient();
  const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
  const pages: SignedPage[] = [];
  for (const page of pageRows ?? []) {
    const { data } = await service.storage.from("marksheets").createSignedUrl(page.storage_path, ttl);
    if (data?.signedUrl) {
      pages.push({
        pageIndex: page.page_index,
        kind: page.kind,
        url: data.signedUrl,
        expiresAt,
      });
    }
  }

  async function sign(path: string | null) {
    if (!path) return null;
    const { data } = await service.storage.from("marksheets").createSignedUrl(path, ttl);
    return data?.signedUrl ?? null;
  }

  const result = row.result as EvaluationDetail["result"];
  const detail: EvaluationDetail = {
    id: row.id,
    title: row.title,
    studentName: row.student_name ?? null,
    subject: row.subject ?? null,
    tags: row.tags ?? [],
    status: row.status,
    sourceType: row.source_type,
    pageCount: row.page_count ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    error: row.error ?? null,
    awarded: result?.overall?.awarded ?? null,
    max: result?.overall?.max ?? null,
    result,
    pages,
    documentUrl: await sign(row.document_path ?? null),
    questionDocumentUrl: await sign(row.question_document_path ?? null),
    llmModel: row.llm_model ?? null,
    llmAttempts: row.llm_attempts ?? 0,
  };
  return NextResponse.json({ evaluation: detail });
}

const PatchSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  studentName: z.string().trim().max(120).nullable().optional(),
  subject: z.string().trim().max(80).nullable().optional(),
  tags: z.array(z.string().trim().max(40)).max(20).optional(),
  result: z
    .object({
      questions: z.array(z.record(z.unknown())),
      unmatchedAnswers: z.array(z.record(z.unknown())).optional(),
      overall: z.record(z.unknown()),
    })
    .passthrough()
    .optional(),
});

export async function PATCH(request: Request, { params }: Params) {
  const { supabase, user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const { id } = await params;
  if (!(await ownedEvaluation(supabase, id, user.id))) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Evaluation not found." } }, { status: 404 });
  }
  const parsed = PatchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "INVALID", message: "Invalid update." } }, { status: 400 });
  }
  const patch: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.studentName !== undefined) patch.student_name = parsed.data.studentName;
  if (parsed.data.subject !== undefined) patch.subject = parsed.data.subject;
  if (parsed.data.tags !== undefined) patch.tags = parsed.data.tags;
  if (parsed.data.result !== undefined) patch.result = parsed.data.result;

  const { error } = await supabase.from("evaluations").update(patch).eq("id", id).eq("user_id", user.id);
  if (error) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { supabase, user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const { id } = await params;
  const row = await ownedEvaluation(supabase, id, user.id);
  if (!row) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Evaluation not found." } }, { status: 404 });
  }

  const { data: pageRows } = await supabase
    .from("evaluation_pages")
    .select("storage_path,llm_storage_path")
    .eq("evaluation_id", id);
  const paths = new Set<string>();
  for (const path of [row.document_path, row.question_document_path]) if (path) paths.add(path);
  for (const page of pageRows ?? []) {
    if (page.storage_path) paths.add(page.storage_path);
    if (page.llm_storage_path) paths.add(page.llm_storage_path);
  }
  const sheetCount = Array.isArray((row.sheet_map as { sheets?: unknown[] } | null)?.sheets)
    ? (row.sheet_map as { sheets: unknown[] }).sheets.length
    : 0;
  for (let i = 0; i < sheetCount; i++) {
    paths.add(`users/${user.id}/${id}/sheets/marksheet-sheet-${i}.jpg`);
  }

  const service = createServiceClient();
  if (paths.size) {
    const { error } = await service.storage.from("marksheets").remove([...paths]);
    if (error) console.warn("[aivaluate] storage cleanup failed", error.message);
  }
  const { error } = await supabase.from("evaluations").delete().eq("id", id).eq("user_id", user.id);
  if (error) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
