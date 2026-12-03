import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerUser } from "@/lib/supabase/server";

const DraftSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(160),
  studentName: z.string().trim().max(120).optional().nullable(),
  subject: z.string().trim().max(80).optional().nullable(),
  tags: z.array(z.string().trim().max(40)).max(20).optional().default([]),
  sourceType: z.enum(["marksheet", "scan", "both"]).default("marksheet"),
  pageCount: z.number().int().nonnegative().max(60),
  documentPath: z.string().max(500).optional().nullable(),
  questionDocumentPath: z.string().max(500).optional().nullable(),
  sheetMap: z
    .object({ sheets: z.array(z.array(z.object({
      pageIndex: z.number().int().nonnegative(),
      x: z.number(), y: z.number(), width: z.number(), height: z.number(),
    }))) })
    .optional()
    .nullable(),
});

export async function POST(request: Request) {
  const { supabase, user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }
  const parsed = DraftSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "INVALID", message: "Invalid draft." } }, { status: 400 });
  }
  const d = parsed.data;
  const prefix = `users/${user.id}/${d.id}/`;
  for (const path of [d.documentPath, d.questionDocumentPath]) {
    if (path && (!path.startsWith(prefix) || path.includes(".."))) {
      return NextResponse.json({ error: { code: "INVALID_PATH", message: "Invalid storage path." } }, { status: 400 });
    }
  }

  const { error } = await supabase.from("evaluations").insert({
    id: d.id,
    user_id: user.id,
    title: d.title,
    student_name: d.studentName ?? null,
    subject: d.subject ?? null,
    tags: d.tags,
    source_type: d.sourceType,
    page_count: d.pageCount,
    document_path: d.documentPath ?? null,
    question_document_path: d.questionDocumentPath ?? null,
    sheet_map: d.sheetMap ?? null,
    status: "pending",
  });
  if (error) {
    return NextResponse.json({ error: { code: "DB_ERROR", message: error.message } }, { status: 500 });
  }
  return NextResponse.json({ id: d.id }, { status: 201 });
}
