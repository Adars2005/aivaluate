import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function source(relative: string) {
  return readFileSync(path.join(process.cwd(), relative), "utf8");
}

describe("stateless / zero-token read path", () => {
  it("does not import the LLM client from the read handler", () => {
    const detailRoute = source("src/app/api/evaluations/[id]/route.ts");
    expect(detailRoute).not.toMatch(/openrouter/i);
    expect(detailRoute).not.toMatch(/fetch\(/);
  });

  it("does not keep sessions in the browser or on the server filesystem", () => {
    const allTs = [
      "src/app/api/evaluations/route.ts",
      "src/app/api/evaluations/[id]/route.ts",
      "src/app/library/page.tsx",
      "src/app/mapping/[id]/page.tsx",
    ];
    for (const file of allTs) {
      const code = source(file);
      expect(code, file).not.toMatch(/localStorage/);
      expect(code, file).not.toMatch(/os\.tmpdir/);
      expect(code, file).not.toMatch(/from ["']fs["']/);
    }
  });

  it("has exactly one LLM call site, centralized in runEvaluation", () => {
    const files = [
      "src/lib/evaluations/runEvaluation.ts",
      "src/app/api/evaluations/route.ts",
      "src/app/api/evaluations/[id]/re-evaluate/route.ts",
    ];
    const total = files.reduce(
      (sum, file) => sum + (source(file).match(/evaluateOnce\(/g)?.length ?? 0),
      0,
    );
    expect(total).toBe(1);
    expect(source("src/lib/evaluations/runEvaluation.ts")).toMatch(/evaluateOnce\(/);
  });

  it("keeps the OpenRouter client out of every Route Handler", () => {
    const routes = [
      "src/app/api/evaluations/route.ts",
      "src/app/api/evaluations/[id]/route.ts",
      "src/app/api/evaluations/[id]/re-evaluate/route.ts",
      "src/app/api/evaluations/draft/route.ts",
    ];
    for (const file of routes) {
      expect(source(file), file).not.toMatch(/@\/lib\/openrouter\/client/);
    }
  });

  it("enforces a daily quota before spending tokens", () => {
    const helper = source("src/lib/evaluations/runEvaluation.ts");
    expect(helper).toMatch(/OPENROUTER_DAILY_LIMIT/);
    expect(helper).toMatch(/QUOTA_EXCEEDED/);
  });
});
