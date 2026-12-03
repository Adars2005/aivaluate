import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProcessResult } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  evaluateOnce: vi.fn(),
  getServerUser: vi.fn(),
  createServiceClient: vi.fn(),
}));

vi.mock("@/lib/openrouter/client", () => ({ evaluateOnce: mocks.evaluateOnce }));
vi.mock("@/lib/supabase/server", () => ({
  getServerUser: mocks.getServerUser,
  createServiceClient: mocks.createServiceClient,
}));

import { EvaluationError, runEvaluation } from "@/lib/evaluations/runEvaluation";

type Update = { table: string; patch: Record<string, unknown> };
type Insert = { table: string; rows: unknown };

const state: {
  row: Record<string, unknown>;
  usageCount: number;
  updates: Update[];
  inserts: Insert[];
} = {
  row: {},
  usageCount: 0,
  updates: [],
  inserts: [],
};

function thenable(value: unknown) {
  return {
    then(resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

function makeQuery(table: string) {
  const query = {
    select: () => query,
    eq: () => query,
    gte: () => query,
    order: () => query,
    maybeSingle: async () => ({ data: table === "evaluations" ? state.row : null, error: null }),
    ...thenable(
      table === "llm_usage"
        ? { count: state.usageCount, error: null }
        : { data: table === "evaluations" ? state.row : null, error: null },
    ),
  };
  return query;
}

function makeUpdate(table: string, patch: Record<string, unknown>) {
  state.updates.push({ table, patch });
  const builder = {
    eq: () => builder,
    ...thenable({ error: null }),
  };
  return builder;
}

const supabase = {
  from: (table: string) => ({
    ...makeQuery(table),
    update: (patch: Record<string, unknown>) => makeUpdate(table, patch),
    insert: async (rows: unknown) => {
      state.inserts.push({ table, rows });
      return { error: null };
    },
  }),
};

const page = {
  pageIndex: 0,
  kind: "marksheet" as const,
  storagePath: "users/u/e/pages/marksheet-0.jpg",
  llmStoragePath: "users/u/e/llm/marksheet-0.jpg",
};

const baseArgs = {
  supabase: supabase as never,
  userId: "u",
  id: "e",
  pages: [page],
  llmPaths: [page.llmStoragePath],
};

beforeEach(() => {
  state.row = { result: null, sheet_map: null, llm_attempts: 0 };
  state.usageCount = 0;
  state.updates = [];
  state.inserts = [];
  mocks.evaluateOnce.mockReset();
  mocks.evaluateOnce.mockResolvedValue({
    data: {
      questions: [
        {
          displayNumber: "1",
          parentNumber: "1",
          text: "Add",
          maxMarks: 2,
          awardedMarks: 2,
          status: "correct",
          regions: [{ pageIndex: 0, x: 0.1, y: 0.1, width: 0.5, height: 0.2 }],
        },
      ],
      unmatchedAnswers: [],
      overallSummary: "Good",
    },
    usage: { model: "test/model:free", promptTokens: 3, completionTokens: 2, totalTokens: 5 },
  });
  mocks.createServiceClient.mockReturnValue({
    storage: {
      from: () => ({
        download: async () => ({
          data: new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" }),
          error: null,
        }),
      }),
    },
  });
});

describe("runEvaluation", () => {
  it("returns cached JSONB without calling the LLM", async () => {
    const cached: ProcessResult = {
      questions: [],
      unmatchedAnswers: [],
      overall: { awarded: 0, max: 0, summary: "cached" },
    };
    state.row = { ...state.row, result: cached };

    const output = await runEvaluation({ ...baseArgs, row: state.row });

    expect(output.cached).toBe(true);
    expect(output.result).toEqual(cached);
    expect(mocks.evaluateOnce).not.toHaveBeenCalled();
    expect(state.updates).toHaveLength(0);
  });

  it("calls the LLM exactly once on a cache miss and persists the result", async () => {
    const output = await runEvaluation({ ...baseArgs, row: state.row });

    expect(mocks.evaluateOnce).toHaveBeenCalledTimes(1);
    expect(output.cached).toBe(false);
    expect(output.result.questions[0].awardedMarks).toBe(2);
    expect(state.updates.some((u) => u.patch.status === "ready")).toBe(true);
    expect(state.inserts.some((i) => i.table === "llm_usage")).toBe(true);
  });

  it("refuses to spend a token when the daily quota is exhausted", async () => {
    state.usageCount = 50;
    await expect(runEvaluation({ ...baseArgs, row: state.row })).rejects.toMatchObject({
      name: "EvaluationError",
      code: "QUOTA_EXCEEDED",
      status: 429,
    } satisfies Partial<EvaluationError>);
    expect(mocks.evaluateOnce).not.toHaveBeenCalled();
  });

  it("rejects paths outside the user's evaluation folder", async () => {
    await expect(
      runEvaluation({
        ...baseArgs,
        row: state.row,
        pages: [{ ...page, storagePath: "users/someone-else/e/pages/x.jpg" }],
      }),
    ).rejects.toMatchObject({ code: "INVALID_PATH", status: 400 });
    expect(mocks.evaluateOnce).not.toHaveBeenCalled();
  });
});
