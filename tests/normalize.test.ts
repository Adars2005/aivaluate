import { describe, expect, it } from "vitest";
import { toProcessResult } from "@/lib/mapping/normalize";
import { EvaluationResponseSchema } from "@/lib/openrouter/schemas";
import type { SheetMap } from "@/lib/types";

describe("toProcessResult", () => {
  it("normalizes status aliases, clamps marks and drops invalid regions", () => {
    const raw = EvaluationResponseSchema.parse({
      questions: [
        {
          displayNumber: "1",
          parentNumber: "1",
          text: "Add 2+2",
          maxMarks: 2,
          awardedMarks: 99,
          status: "partially_correct",
          regions: [
            { pageIndex: 0, x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
            { pageIndex: 9, x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
          ],
        },
      ],
      unmatchedAnswers: [],
      overallSummary: "Good work.",
    });

    const result = toProcessResult(raw, 1);
    expect(result.questions[0].awardedMarks).toBe(2);
    expect(result.questions[0].status).toBe("partial");
    expect(result.questions[0].regions).toHaveLength(1);
    expect(result.overall).toMatchObject({ awarded: 2, max: 2 });
  });

  it("maps composite-sheet regions back to original pages", () => {
    const sheetMap: SheetMap = {
      sheets: [
        [
          { pageIndex: 0, x: 0, y: 0, width: 0.5, height: 1 },
          { pageIndex: 1, x: 0.5, y: 0, width: 0.5, height: 1 },
        ],
      ],
    };
    const raw = EvaluationResponseSchema.parse({
      questions: [
        {
          displayNumber: "2",
          parentNumber: "2",
          text: "Second question",
          maxMarks: 3,
          awardedMarks: 2,
          status: "correct",
          regions: [{ pageIndex: 0, x: 0.6, y: 0.2, width: 0.3, height: 0.4 }],
        },
      ],
    });

    const result = toProcessResult(raw, 2, sheetMap);
    expect(result.questions[0].regions[0].pageIndex).toBe(1);
    expect(result.questions[0].regions[0].x).toBeCloseTo(0.2);
    expect(result.questions[0].regions[0].y).toBeCloseTo(0.2);
  });
});
