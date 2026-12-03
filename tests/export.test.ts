import { describe, expect, it } from "vitest";
import { buildReportPdf, toCsv } from "@/lib/export/report";
import type { EvaluationDetail } from "@/lib/types";

const evaluation = {
  id: "00000000-0000-4000-8000-000000000000",
  title: "Class 10, Maths",
  studentName: "Asha",
  subject: "Maths",
  tags: [],
  status: "ready",
  sourceType: "marksheet",
  pageCount: 1,
  createdAt: "2026-11-27T00:00:00.000Z",
  updatedAt: "2026-11-27T00:00:00.000Z",
  error: null,
  awarded: 4,
  max: 5,
  result: {
    questions: [
      {
        id: "1-0",
        displayNumber: "1",
        parentNumber: "1",
        subpart: null,
        text: "Add 2+2",
        maxMarks: 5,
        awardedMarks: 4,
        status: "partial",
        feedback: 'Good work, "nearly there"',
        regions: [],
        transcribedAnswer: "4",
      },
    ],
    unmatchedAnswers: [],
    overall: { awarded: 4, max: 5, summary: "Well done." },
  },
  pages: [],
  documentUrl: null,
  questionDocumentUrl: null,
  llmModel: "test/model:free",
  llmAttempts: 1,
} as EvaluationDetail;

describe("report export", () => {
  it("escapes CSV cells with commas and quotes", () => {
    const csv = toCsv(evaluation);
    expect(csv).toContain('"Good work, ""nearly there"""');
    expect(csv.split("\r\n")).toHaveLength(2);
  });

  it("generates a real PDF from cached data", async () => {
    const bytes = await buildReportPdf(evaluation);
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    expect(header).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(500);
  });
});
