export type AiProvider = "openrouter" | "groq";

/** Groq's Qwen 3.8 vision model accepts at most 3 images per request. */
export const GROQ_MAX_IMAGES = 3;

export function activeProvider(): AiProvider {
  const configured = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (!configured || configured === "openrouter") return "openrouter";
  if (configured === "groq") return "groq";
  throw new Error(`Unsupported AI_PROVIDER "${configured}". Use "openrouter" or "groq".`);
}

export function providerImageLimit(provider: AiProvider = activeProvider()) {
  if (provider === "groq") return GROQ_MAX_IMAGES;
  return Math.max(1, Number(process.env.MAX_LLM_IMAGES ?? 20));
}
