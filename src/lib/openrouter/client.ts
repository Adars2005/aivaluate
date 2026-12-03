import { EVALUATE_MARKSHEET_PROMPT } from "@/lib/openrouter/prompts";
import { responseSchema } from "@/lib/openrouter/schemas";
import { dataUrlToBase64 } from "@/lib/pdf/image";

const DEFAULT_MODEL = "nvidia/nemotron-3.5-super-vl:free";
const DEFAULT_FALLBACKS = [
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
  "openrouter/free",
];

type FetchLike = typeof globalThis.fetch;

function candidates() {
  const configured = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL;
  const fallbacks = (process.env.OPENROUTER_FALLBACK_MODELS ?? DEFAULT_FALLBACKS.join(","))
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set([configured, ...fallbacks])];
}

/**
 * Pick a single image-capable model BEFORE the request. Checking the catalog
 * costs no LLM tokens and means one evaluation makes exactly one LLM call,
 * even if the originally configured model has been retired.
 */
export async function resolveModel(fetchImpl: FetchLike = globalThis.fetch): Promise<string> {
  const models = candidates();
  try {
    const res = await fetchImpl("https://openrouter.ai/api/v1/models?input_modalities=image", {
      headers: { "User-Agent": "aivaluate/1.0" },
    });
    if (!res.ok) return models[0];
    const body = (await res.json()) as {
      data?: Array<{ id: string; architecture?: { input_modalities?: string[] } }>;
    };
    const available = new Map(
      (body.data ?? []).map((m) => [m.id, m.architecture?.input_modalities ?? []]),
    );
    for (const model of models) {
      const modalities = available.get(model);
      if (modalities && modalities.includes("image")) return model;
    }
    console.warn("[aivaluate] no configured free model supports images; using first candidate", models[0]);
  } catch (error) {
    console.warn("[aivaluate] OpenRouter catalog check failed; using configured model", error);
  }
  return models[0];
}

export type LlmUsage = {
  model: string;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
};

/** Turn provider failures into actionable text instead of raw JSON in the UI. */
export function formatOpenRouterError(status: number, body: string) {
  let message = body.slice(0, 400);
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string; code?: number } };
    if (parsed.error?.message) message = parsed.error.message;
  } catch {
    // Keep the raw text when the provider did not return JSON.
  }

  if (status === 401) {
    return "OpenRouter rejected the API key. Check OPENROUTER_API_KEY and redeploy.";
  }
  if (status === 402) {
    return "OpenRouter credits are exhausted. Add credits or use a free model after its daily reset.";
  }
  if (status === 429 && /free-models-per-day|free[- ]model/i.test(body)) {
    return "OpenRouter's free-model daily limit has been reached. Add credits to OpenRouter or try again after the daily reset.";
  }
  if (status === 429) {
    return "OpenRouter rate limit reached. Wait a moment, then retry this evaluation.";
  }
  if (status === 404 && /model/i.test(message)) {
    return "The selected OpenRouter model is unavailable. Choose a different model and retry.";
  }
  return `OpenRouter request failed (${status}): ${message}`;
}

/**
 * THE single LLM request for an evaluation. No internal retries: a failure
 * leaves the evaluation in `failed` and the user decides whether to retry.
 */
export async function evaluateOnce(
  input: { images: string[]; extraText?: string },
  fetchImpl: FetchLike = globalThis.fetch,
): Promise<{ data: unknown; usage: LlmUsage }> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is missing. Add it to .env.local.");

  const maxBytes = Number(process.env.MAX_LLM_PAYLOAD_BYTES ?? 20_000_000);
  const payloadBytes = input.images.reduce((sum, img) => sum + dataUrlToBase64(img).data.length, 0);
  if (payloadBytes > maxBytes) {
    throw new Error(`Page images are too large for one request (${Math.round(payloadBytes / 1_000_000)}MB). Try fewer pages.`);
  }

  const model = await resolveModel(fetchImpl);
  const content = [
    { type: "text", text: EVALUATE_MARKSHEET_PROMPT },
    ...input.images.map((image) => ({
      type: "image_url",
      image_url: { url: image, detail: "high" },
    })),
    ...(input.extraText ? [{ type: "text", text: input.extraText }] : []),
  ];

  const res = await fetchImpl("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
      "X-Title": "aivaluate",
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content }],
      response_format: {
        type: "json_schema",
        json_schema: { name: "marksheet_evaluation", strict: true, schema: responseSchema },
      },
      temperature: 0.2,
      max_tokens: 4000,
    }),
  });

  if (!res.ok) {
    throw new Error(formatOpenRouterError(res.status, await res.text()));
  }

  const body = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };
  const text = body.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenRouter returned no content.");

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("OpenRouter returned invalid JSON.");
  }

  return {
    data,
    usage: {
      model,
      promptTokens: body.usage?.prompt_tokens ?? null,
      completionTokens: body.usage?.completion_tokens ?? null,
      totalTokens: body.usage?.total_tokens ?? null,
    },
  };
}
