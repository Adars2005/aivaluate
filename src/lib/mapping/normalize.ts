import type {
  AnswerRegion,
  ProcessResult,
  Question,
  QuestionStatus,
  SheetMap,
  UnmatchedAnswer,
} from "@/lib/types";
import type { EvaluationResponse } from "@/lib/openrouter/schemas";
import { mapSheetRegions } from "@/lib/pdf/compose";

function clamp01(n: number) {
  if (Number.isNaN(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function normalizeRegion(region: AnswerRegion, pageCount: number): AnswerRegion | null {
  const pageIndex = Math.round(region.pageIndex);
  if (pageIndex < 0 || pageIndex >= pageCount) return null;
  let { x, y, width, height } = region;
  x = clamp01(x);
  y = clamp01(y);
  width = clamp01(width);
  height = clamp01(height);
  if (x + width > 1) width = 1 - x;
  if (y + height > 1) height = 1 - y;
  if (width < 0.02 || height < 0.02) return null;
  return { pageIndex, x, y, width, height };
}

function sortKey(parentNumber: string, subpart: string | null) {
  const n = parseInt(parentNumber.replace(/\D/g, ""), 10);
  const num = Number.isNaN(n) ? 9999 : n;
  return num * 100 + (subpart ? subpart.toLowerCase().charCodeAt(0) : 0);
}

function slug(displayNumber: string) {
  return displayNumber.replace(/\s+/g, "").toLowerCase();
}

const STATUS_ALIASES: Record<string, QuestionStatus> = {
  partially_correct: "partial",
  partly_correct: "partial",
  "partially correct": "partial",
  partially: "partial",
  wrong: "incorrect",
  not_attempted: "unanswered",
  not_answered: "unanswered",
  skipped: "unanswered",
};

function normalizeStatus(raw: string, hasRegions: boolean): QuestionStatus {
  if (raw === "correct" || raw === "partial" || raw === "incorrect" || raw === "unanswered") return raw;
  if (Object.prototype.hasOwnProperty.call(STATUS_ALIASES, raw)) return STATUS_ALIASES[raw];
  return hasRegions ? "partial" : "unanswered";
}

/** Convert the single LLM response into the cached ProcessResult shape. */
export function toProcessResult(
  response: EvaluationResponse,
  pageCount: number,
  sheetMap: SheetMap = { sheets: [] },
): ProcessResult {
  const seen = new Set<string>();
  const questions: Question[] = response.questions.map((q, index) => {
    const displayNumber = (q.displayNumber || String(index + 1)).replace(/\s+/g, "");
    let unique = displayNumber;
    let suffix = 2;
    while (seen.has(slug(unique))) unique = `${displayNumber}-${suffix++}`;
    seen.add(slug(unique));

    const maxMarks = Math.max(1, q.maxMarks ?? 1);
    const regions = mapSheetRegions(q.regions ?? [], sheetMap)
      .map((r) => normalizeRegion(r, pageCount))
      .filter((r): r is AnswerRegion => r !== null);
    let status = normalizeStatus(q.status ?? "unanswered", regions.length > 0);
    if (status !== "unanswered" && regions.length === 0 && (q.awardedMarks ?? 0) === 0) {
      status = "unanswered";
    }
    const awarded = Math.min(maxMarks, Math.max(0, q.awardedMarks ?? 0));

    return {
      id: `${unique}-${index}`,
      displayNumber: unique,
      parentNumber: q.parentNumber || unique.replace(/\D+$/, "") || unique,
      subpart: q.subpart ?? null,
      text: q.text ?? "",
      maxMarks,
      awardedMarks: status === "unanswered" ? 0 : awarded,
      status,
      feedback: q.feedback ?? (status === "unanswered" ? "This question was not attempted." : ""),
      regions,
      transcribedAnswer: q.transcribedAnswer ?? "",
    };
  });

  questions.sort((a, b) => sortKey(a.parentNumber, a.subpart) - sortKey(b.parentNumber, b.subpart));

  const unmatchedAnswers: UnmatchedAnswer[] = (response.unmatchedAnswers ?? []).map((item, i) => ({
    id: `unmatched-${i}`,
    transcribedText: item.transcribedText ?? "",
    regions: mapSheetRegions(item.regions ?? [], sheetMap)
      .map((r) => normalizeRegion(r, pageCount))
      .filter((r): r is AnswerRegion => r !== null),
  }));

  return {
    questions,
    unmatchedAnswers,
    overall: {
      awarded: questions.reduce((sum, q) => sum + q.awardedMarks, 0),
      max: questions.reduce((sum, q) => sum + q.maxMarks, 0),
      summary: response.overallSummary || "Evaluation complete. Review the mapped answers on the sheet.",
    },
  };
}
