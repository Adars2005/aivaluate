import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerUser } from "@/lib/supabase/server";
import { EvaluationError, runEvaluation } from "@/lib/evaluations/runEvaluation";
import type { EvaluationSummary } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

const EvaluateSchema = z.object({
  id: z.string().uuid(),
  consent: z.literal(true),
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
  llmPaths: z.array(z.string().max(500)).min(1).max(200),
});

function toSummary(row: Record<string, unknown>): EvaluationSummary {
  const result = row.result as { overall?: { awarded?: number; max?: number } } | null;
  return {
    id: row.id as string,
    title: row.title as string,
    studentName: (row.student_name as string | null) ?? null,
    subject: (row.subject as string | null) ?? null,
    tags: (row.tags as string[] | null) ?? [],
    status: row.status as EvaluationSummary["status"],
    sourceType: row.source_type as EvaluationSummary["sourceType"],
    pageCount: (row.page_count as number) ?? 0,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    error: (row.error as string | null) ?? null,
    awarded: result?.overall?.awarded ?? null,
    max: result?.overall?.max ?? null,
  };
}

export async function GET(request: Request) {
  const { supabase, user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const subject = (url.searchParams.get("subject") ?? "").trim().slice(0, 80);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 30)));
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0));

  let query = supabase
    .from("evaluations")
    .select("id,title,student_name,subject,tags,status,source_type,page_count,created_at,updated_at,error,result")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (subject) query = query.eq("subject", subject);
  if (q) query = query.or(`title.ilike.%${q}%,student_name.ilike.%${q}%`);

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  }
  return NextResponse.json({ evaluations: (data ?? []).map((row) => toSummary(row as Record<string, unknown>)) });
}

/** Idempotent on evaluation id. All LLM work is delegated to runEvaluation(). */
export async function POST(request: Request) {
  const { supabase, user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const parsed = EvaluateSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "INVALID", message: "Consent and page data are required." } }, { status: 400 });
  }
  const { id, pages, llmPaths } = parsed.data;

  const { data: row } = await supabase
    .from("evaluations")
    .select("id,user_id,status,result,page_count,sheet_map,llm_attempts")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!row) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Evaluation not found." } }, { status: 404 });
  }

  try {
    const output = await runEvaluation({
      supabase,
      userId: user.id,
      id,
      pages,
      llmPaths,
      row: { result: row.result, sheet_map: row.sheet_map, llm_attempts: row.llm_attempts },
    });
    return NextResponse.json(output);
  } catch (err) {
    if (err instanceof EvaluationError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    }
    throw err;
  }
}
