import { afterEach, describe, expect, it, vi } from "vitest";
import { evaluateOnce, resolveModel } from "@/lib/openrouter/client";

const image = "data:image/jpeg;base64,AAAA";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("evaluateOnce", () => {
  it("chooses an image-capable model and makes exactly one LLM request", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubEnv("OPENROUTER_MODEL", "retired/model:free");
    vi.stubEnv("OPENROUTER_FALLBACK_MODELS", "good/model:free");

    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/api/v1/models")) {
        return new Response(
          JSON.stringify({
            data: [
              { id: "good/model:free", architecture: { input_modalities: ["text", "image"] } },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ questions: [] }) } }],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
        }),
        { status: 200 },
      );
    });

    const result = await evaluateOnce({ images: [image] }, fetchMock as unknown as typeof globalThis.fetch);
    const urls = fetchMock.mock.calls.map((call) => String(call[0]));

    expect(urls.filter((u) => u.includes("/chat/completions"))).toHaveLength(1);
    expect(result.usage.model).toBe("good/model:free");
    expect(result.usage.totalTokens).toBe(15);
    expect(result.data).toEqual({ questions: [] });
  });

  it("turns the OpenRouter free-tier limit into a friendly error without retrying", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      if (String(input).includes("/api/v1/models")) {
        return new Response(JSON.stringify({ data: [] }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          error: { message: "Rate limit exceeded: free-models-per-day", code: 429 },
        }),
        { status: 429 },
      );
    });

    await expect(
      evaluateOnce({ images: [image] }, fetchMock as unknown as typeof globalThis.fetch),
    ).rejects.toThrow(/free-model daily limit/);
    expect(fetchMock.mock.calls.filter((call) => String(call[0]).includes("/chat/completions"))).toHaveLength(1);
  });

  it("rejects oversized payloads before any request", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubEnv("MAX_LLM_PAYLOAD_BYTES", "10");
    const fetchMock = vi.fn() as unknown as typeof globalThis.fetch;
    await expect(
      evaluateOnce({ images: ["data:image/jpeg;base64," + "A".repeat(100)] }, fetchMock),
    ).rejects.toThrow(/too large/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses Groq's vision model with JSON mode in exactly one request", async () => {
    vi.stubEnv("AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");
    vi.stubEnv("GROQ_MODEL", "qwen/qwen3.8-27b");

    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ questions: [] }) } }],
          usage: { prompt_tokens: 20, completion_tokens: 8, total_tokens: 28 },
        }),
        { status: 200 },
      ),
    );

    const result = await evaluateOnce(
      { images: [image] },
      fetchMock as unknown as typeof globalThis.fetch,
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as any;
    expect(String(url)).toBe("https://api.groq.com/openai/v1/chat/completions");
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe("qwen/qwen3.8-27b");
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.max_completion_tokens).toBe(4000);
    expect(body.messages[0].content[0].text).toContain("JSON schema");
    expect(result.usage.model).toBe("qwen/qwen3.8-27b");
    expect(result.usage.totalTokens).toBe(28);
  });

  it("turns a Groq rate limit into a friendly error without retrying", async () => {
    vi.stubEnv("AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");

    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ error: { message: "Rate limit reached" } }), { status: 429 }),
    );

    await expect(
      evaluateOnce({ images: [image] }, fetchMock as unknown as typeof globalThis.fetch),
    ).rejects.toThrow(/Groq's rate limit/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("resolveModel", () => {
  it("uses the configured model when the catalog is unavailable", async () => {
    vi.stubEnv("OPENROUTER_MODEL", "configured/model:free");
    const fetchMock = vi.fn(async () => {
      throw new Error("offline");
    }) as unknown as typeof globalThis.fetch;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await resolveModel(fetchMock)).toBe("configured/model:free");
    expect(warn).toHaveBeenCalled();
  });
});
