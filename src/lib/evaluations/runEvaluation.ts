import { createServiceClient } from "@/lib/supabase/server";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { providerImageLimit } from "@/lib/ai/provider";
import { evaluateOnce } from "@/lib/openrouter/client";
import { EvaluationResponseSchema } from "@/lib/openrouter/schemas";
import { toProcessResult } from "@/lib/mapping/normalize";
import { mimeFromPath } from "@/lib/pdf/image";
import type { PageDescriptor, ProcessResult, SheetMap } from "@/lib/types";

type SupabaseServer = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export class EvaluationError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "EvaluationError";
  }
}

export type RunEvaluationInput = {
  supabase: SupabaseServer;
  userId: string;
  id: string;
  pages: PageDescriptor[];
  llmPaths: string[];
  row: {
    result?: unknown;
    sheet_map?: unknown;
    llm_attempts?: number | null;
  };
};

export type RunEvaluationOutput = {
  result: ProcessResult;
  status: "ready";
  cached: boolean;
};

const MAX_PAGES = Number(process.env.MAX_EVAL_PAGES ?? 60);
const DAILY_LIMIT = Number(process.env.OPENROUTER_DAILY_LIMIT ?? 50);

/**
 * The one and only place that performs an evaluation. Both first-time upload
 * and explicit re-evaluate go through here, so the single-call invariant has a
 * single audit point.
 */
export async function runEvaluation(input: RunEvaluationInput): Promise<RunEvaluationOutput> {
  const { supabase, userId, id, pages, llmPaths, row } = input;

  // CACHE HIT: return stored JSONB without touching the LLM client.
  if (row.result) {
    return { result: row.result as ProcessResult, status: "ready", cached: true };
  }

  const prefix = `users/${userId}/${id}/`;
  if (pages.some((p) => !p.storagePath.startsWith(prefix) || !p.llmStoragePath.startsWith(prefix))) {
    throw new EvaluationError("INVALID_PATH", 400, "Invalid page path.");
  }
  if (llmPaths.some((p) => !p.startsWith(prefix))) {
    throw new EvaluationError("INVALID_PATH", 400, "Invalid LLM page path.");
  }
  const marksheetPages = pages.filter((p) => p.kind === "marksheet");
  if (!marksheetPages.length) {
    throw new EvaluationError("INVALID", 400, "At least one marksheet page is required.");
  }
  if (marksheetPages.length > MAX_PAGES) {
    throw new EvaluationError("TOO_MANY_PAGES", 400, `Maximum ${MAX_PAGES} pages.`);
  }
  const imageLimit = providerImageLimit();
  if (llmPaths.length > imageLimit) {
    throw new EvaluationError(
      "TOO_MANY_IMAGES",
      400,
      `The configured AI provider accepts at most ${imageLimit} images per evaluation.`,
    );
  }

  // Quota is enforced against usage rows before any token is spent.
  if (Number.isFinite(DAILY_LIMIT)) {
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    const { count, error } = await supabase
      .from("llm_usage")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since.toISOString());
    if (error) throw new EvaluationError("DB_ERROR", 500, error.message);
    if ((count ?? 0) >= DAILY_LIMIT) {
      throw new EvaluationError(
        "QUOTA_EXCEEDED",
        429,
        `Today's limit of ${DAILY_LIMIT} AI evaluations has been reached. Try again tomorrow.`,
      );
    }
  }

  await supabase
    .from("evaluations")
    .update({ status: "processing", llm_attempts: (row.llm_attempts ?? 0) + 1, error: null })
    .eq("id", id)
    .eq("user_id", userId);

  try {
    const service = createServiceClient();
    const images: string[] = [];
    for (const path of llmPaths) {
      const { data: blob, error } = await service.storage.from("marksheets").download(path);
      if (error || !blob) throw new Error(`Could not read ${path}: ${error?.message ?? "missing"}`);
      const buffer = Buffer.from(await blob.arrayBuffer());
      images.push(`data:${mimeFromPath(path)};base64,${buffer.toString("base64")}`);
    }

    const sheetMap = (row.sheet_map ?? { sheets: [] }) as SheetMap;
    const extraText = sheetMap.sheets.length
      ? `Page map for composite images (original page index and normalized cell rectangle):\n${JSON.stringify(sheetMap)}`
      : undefined;

    // The single LLM request for this evaluation.
    const { data: raw, usage } = await evaluateOnce({ images, extraText });
    const parsed = EvaluationResponseSchema.parse(raw);
    const result = toProcessResult(parsed, marksheetPages.length, sheetMap);

    const { error: updateError } = await supabase
      .from("evaluations")
      .update({
        status: "ready",
        result,
        llm_model: usage.model,
        consent_at: new Date().toISOString(),
        error: null,
      })
      .eq("id", id)
      .eq("user_id", userId);
    if (updateError) throw new Error(updateError.message);

    await supabase.from("llm_usage").insert({
      evaluation_id: id,
      user_id: userId,
      model: usage.model,
      prompt_tokens: usage.promptTokens,
      completion_tokens: usage.completionTokens,
      total_tokens: usage.totalTokens,
      cost_usd: 0,
    });

    return { result, status: "ready", cached: false };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Evaluation failed";
    console.error("[aivaluate] evaluation failed", message);
    await supabase
      .from("evaluations")
      .update({ status: "failed", error: message.slice(0, 1000) })
      .eq("id", id)
      .eq("user_id", userId);
    throw new EvaluationError("EVALUATION_FAILED", 500, message);
  }
}
