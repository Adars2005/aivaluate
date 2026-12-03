import { NextResponse } from "next/server";
import { createServiceClient, getServerUser } from "@/lib/supabase/server";
import { EvaluationError, runEvaluation } from "@/lib/evaluations/runEvaluation";
import { mimeFromPath } from "@/lib/pdf/image";
import type { PageDescriptor, SheetMap } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * Explicit re-evaluation: copies the source images to a NEW evaluation record,
 * then performs one fresh LLM call. The old result is never overwritten, so
 * "one call per evaluation record" remains true.
 */
export async function POST(_request: Request, { params }: Params) {
  const { supabase, user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const { id: oldId } = await params;
  const { data: old } = await supabase
    .from("evaluations")
    .select("*")
    .eq("id", oldId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!old) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Evaluation not found." } }, { status: 404 });
  }

  const { data: oldPages } = await supabase
    .from("evaluation_pages")
    .select("page_index,kind,storage_path,llm_storage_path,width,height")
    .eq("evaluation_id", oldId)
    .order("page_index", { ascending: true });
  if (!oldPages?.length) {
    return NextResponse.json(
      { error: { code: "NO_PAGES", message: "The original page images are no longer available." } },
      { status: 409 },
    );
  }

  const newId = crypto.randomUUID();
  const oldPrefix = `users/${user.id}/${oldId}/`;
  const newPrefix = `users/${user.id}/${newId}/`;
  const service = createServiceClient();

  async function copyPath(from: string, to: string) {
    const { data: blob, error } = await service.storage.from("marksheets").download(from);
    if (error || !blob) throw new Error(`Could not copy ${from}: ${error?.message ?? "missing"}`);
    const { error: uploadError } = await service.storage
      .from("marksheets")
      .upload(to, blob, { contentType: mimeFromPath(from), upsert: true });
    if (uploadError) throw new Error(uploadError.message);
  }

  const copies: Array<{ from: string; to: string }> = [];
  for (const path of [old.document_path, old.question_document_path]) {
    if (path && path.startsWith(oldPrefix)) {
      copies.push({ from: path, to: newPrefix + path.slice(oldPrefix.length) });
    }
  }
  for (const page of oldPages) {
    copies.push({ from: page.storage_path, to: newPrefix + page.storage_path.slice(oldPrefix.length) });
    copies.push({ from: page.llm_storage_path, to: newPrefix + page.llm_storage_path.slice(oldPrefix.length) });
  }

  const sheetMap = (old.sheet_map ?? { sheets: [] }) as SheetMap;
  const sheetPaths = sheetMap.sheets.map((_, i) => `${oldPrefix}sheets/marksheet-sheet-${i}.jpg`);
  const newSheetPaths = sheetPaths.map((path) => newPrefix + path.slice(oldPrefix.length));

  try {
    for (const item of copies) await copyPath(item.from, item.to);
    for (const path of sheetPaths) {
      try {
        await copyPath(path, newPrefix + path.slice(oldPrefix.length));
      } catch {
        // Legacy evaluations may not have sheets; individual LLM pages are copied.
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not copy source images";
    return NextResponse.json({ error: { code: "COPY_FAILED", message } }, { status: 500 });
  }

  const { error: rowError } = await supabase.from("evaluations").insert({
    id: newId,
    user_id: user.id,
    title: old.title,
    student_name: old.student_name,
    subject: old.subject,
    tags: old.tags ?? [],
    source_type: old.source_type,
    status: "pending",
    document_path: old.document_path ? newPrefix + old.document_path.slice(oldPrefix.length) : null,
    question_document_path: old.question_document_path ? newPrefix + old.question_document_path.slice(oldPrefix.length) : null,
    page_count: old.page_count,
    sheet_map: old.sheet_map ?? null,
    consent_at: old.consent_at ?? new Date().toISOString(),
  });
  if (rowError) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: rowError.message } }, { status: 500 });
  }

  const pages: PageDescriptor[] = oldPages.map((page) => ({
    pageIndex: page.page_index,
    kind: page.kind,
    storagePath: newPrefix + page.storage_path.slice(oldPrefix.length),
    llmStoragePath: newPrefix + page.llm_storage_path.slice(oldPrefix.length),
    width: page.width ?? undefined,
    height: page.height ?? undefined,
  }));
  const { error: pagesError } = await supabase.from("evaluation_pages").insert(
    pages.map((p) => ({
      evaluation_id: newId,
      page_index: p.pageIndex,
      kind: p.kind,
      storage_path: p.storagePath,
      llm_storage_path: p.llmStoragePath,
      width: p.width ?? null,
      height: p.height ?? null,
    })),
  );
  if (pagesError) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: pagesError.message } }, { status: 500 });
  }

  const llmPaths = newSheetPaths.length
    ? newSheetPaths
    : pages.filter((p) => p.kind === "marksheet").map((p) => p.llmStoragePath);

  try {
    const output = await runEvaluation({
      supabase,
      userId: user.id,
      id: newId,
      pages,
      llmPaths,
      row: { result: null, sheet_map: old.sheet_map, llm_attempts: 0 },
    });
    return NextResponse.json({ id: newId, evaluationId: newId, ...output }, { status: 201 });
  } catch (err) {
    if (err instanceof EvaluationError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    }
    throw err;
  }
}
