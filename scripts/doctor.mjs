#!/usr/bin/env node
/**
 * Preflight check for aivaluate. Reads .env.local, never prints secret values.
 * Usage: npm run doctor
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const ENV_FILE = resolve(ROOT, ".env.local");
const BASE_REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];

function loadEnv(path) {
  const values = {};
  if (!existsSync(path)) return values;
  for (const rawLine of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

const env = loadEnv(ENV_FILE);
const provider = (env.AI_PROVIDER || "openrouter").trim().toLowerCase();
const providerKey = provider === "groq" ? "GROQ_API_KEY" : "OPENROUTER_API_KEY";
const REQUIRED = [...BASE_REQUIRED, providerKey];
const problems = [];
const warnings = [];

function mark(ok, label, detail) {
  const icon = ok ? "OK " : "FAIL";
  console.log(`  [${icon}] ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) problems.push(label);
}

function warn(label) {
  console.log(`  [WARN] ${label}`);
  warnings.push(label);
}

function has(key) {
  return typeof env[key] === "string" && env[key].trim().length > 0;
}

function hasPlaceholder(key) {
  return /your-|example|placeholder|xxxx|changeme/i.test(env[key] ?? "");
}

function mask(value) {
  if (!value) return "empty";
  if (value.length <= 8) return "set";
  return `${value.slice(0, 3)}…${value.slice(-3)} (${value.length} chars)`;
}

console.log("\naivaluate preflight\n");
console.log(`Env file: ${existsSync(ENV_FILE) ? ".env.local" : "MISSING"}`);
console.log(`AI provider: ${provider}\n`);
if (!["openrouter", "groq"].includes(provider)) {
  mark(false, "AI_PROVIDER", `unsupported value "${provider}" — use "openrouter" or "groq"`);
}

console.log("Required variables");
for (const key of REQUIRED) {
  if (!has(key)) mark(false, key, "missing or empty");
  else if (hasPlaceholder(key)) mark(false, key, "looks like a placeholder");
  else mark(true, key, mask(env[key]));
}

const supabaseUrl = (env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY ?? "";

if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(supabaseUrl)) {
  if (supabaseUrl) warn("Supabase URL is not the usual https://<project-ref>.supabase.co form");
} else {
  console.log(`\nSupabase project: ${new URL(supabaseUrl).hostname}`);
}

async function get(url, key, extraHeaders = {}) {
  const res = await fetch(url, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      ...extraHeaders,
    },
    signal: AbortSignal.timeout(15_000),
  });
  return res;
}

async function checkSupabase() {
  if (!supabaseUrl || !anonKey) {
    warn("Skipping Supabase checks: URL/anon key missing");
    return;
  }

  console.log("\nSupabase");
  try {
    const health = await fetch(`${supabaseUrl}/auth/v1/health`, {
      headers: { apikey: anonKey },
      signal: AbortSignal.timeout(15_000),
    });
    mark(health.ok, "Auth service reachable", `HTTP ${health.status}`);
  } catch (error) {
    mark(false, "Auth service reachable", error.message);
  }

  try {
    const settings = await get(`${supabaseUrl}/auth/v1/settings`, anonKey);
    if (!settings.ok) {
      mark(false, "Auth settings readable", `HTTP ${settings.status}`);
    } else {
      const data = await settings.json();
      mark(true, "Auth settings readable");
      if (data.disable_signup) {
        warn("Email signup is DISABLED in Supabase Auth settings");
      } else {
        console.log("  [OK ] Email signup enabled");
      }
      if (data.mailer_autoconfirm) {
        console.log("  [OK ] Email confirmation is OFF (dev-friendly; turn on for production)");
      } else {
        console.log("  [OK ] Email confirmation is ON (recommended for production)");
      }
      if (data.external?.email === false) {
        warn("Email provider may be disabled");
      }
    }
  } catch (error) {
    mark(false, "Auth settings readable", error.message);
  }

  if (!serviceKey || hasPlaceholder("SUPABASE_SERVICE_ROLE_KEY")) {
    warn("Skipping database/bucket checks: service-role key missing");
    return;
  }

  const tables = ["profiles", "evaluations", "evaluation_pages", "llm_usage"];
  for (const table of tables) {
    try {
      const res = await get(`${supabaseUrl}/rest/v1/${table}?select=*&limit=1`, serviceKey, {
        Prefer: "count=exact",
        Range: "0-0",
      });
      if (res.status === 404) mark(false, `Table ${table}`, "not found — run migrations");
      else if (res.status === 401 || res.status === 403) mark(false, `Table ${table}`, "key rejected");
      else if (!res.ok) mark(false, `Table ${table}`, `HTTP ${res.status}`);
      else mark(true, `Table ${table}`, "exists");
    } catch (error) {
      mark(false, `Table ${table}`, error.message);
    }
  }

  try {
    const res = await get(`${supabaseUrl}/storage/v1/bucket/marksheets`, serviceKey);
    if (res.status === 404 || res.status === 400) {
      mark(false, "Storage bucket marksheets", "not found — run migrations");
    } else if (!res.ok) {
      mark(false, "Storage bucket marksheets", `HTTP ${res.status}`);
    } else {
      const bucket = await res.json();
      mark(true, "Storage bucket marksheets", bucket.public ? "PUBLIC (should be private)" : "private");
      if (bucket.public) warn("marksheets bucket is public; it should be private");
    }
  } catch (error) {
    mark(false, "Storage bucket marksheets", error.message);
  }
}

async function checkOpenRouter() {
  const key = env.OPENROUTER_API_KEY ?? "";
  if (!key || hasPlaceholder("OPENROUTER_API_KEY")) {
    warn("Skipping OpenRouter checks: key missing");
    return;
  }

  console.log("\nOpenRouter");
  try {
    const res = await fetch("https://openrouter.ai/api/v1/key", {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      mark(false, "API key accepted", `HTTP ${res.status}`);
    } else {
      const data = await res.json();
      const info = data?.data ?? {};
      const limit = info.limit ?? "no hard limit";
      const remaining = info.limit_remaining ?? "unknown";
      mark(true, "API key accepted", `limit ${limit}, remaining ${remaining}`);
      if (typeof info.limit_remaining === "number" && info.limit_remaining <= 0) {
        warn("OpenRouter credit limit is exhausted");
      }
    }
  } catch (error) {
    mark(false, "API key accepted", error.message);
  }

  try {
    const res = await fetch("https://openrouter.ai/api/v1/models", {
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      mark(false, "Model catalog reachable", `HTTP ${res.status}`);
      return;
    }
    const data = await res.json();
    const models = new Map((data.data ?? []).map((m) => [m.id, m]));
    const primary = env.OPENROUTER_MODEL || "nvidia/nemotron-3.5-super-vl:free";
    const fallbacks = (env.OPENROUTER_FALLBACK_MODELS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    for (const [label, id] of [["primary model", primary], ...fallbacks.map((m) => ["fallback model", m])]) {
      const model = models.get(id);
      if (!model) {
        warn(`${label} ${id} is not in the live catalog`);
        continue;
      }
      const inputs = model.architecture?.input_modalities ?? [];
      if (!inputs.includes("image")) warn(`${label} ${id} may not accept images`);
      else console.log(`  [OK ] ${label} ${id} accepts images`);
    }
  } catch (error) {
    mark(false, "Model catalog reachable", error.message);
  }
}

async function checkGroq() {
  const key = env.GROQ_API_KEY ?? "";
  if (!key || hasPlaceholder("GROQ_API_KEY")) {
    warn("Skipping Groq checks: key missing");
    return;
  }

  console.log("\nGroq");
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      mark(false, "API key accepted", `HTTP ${res.status}`);
      return;
    }
    const data = await res.json();
    mark(true, "API key accepted");
    const model = env.GROQ_MODEL || "qwen/qwen3.8-27b";
    const available = (data.data ?? []).some((m) => m.id === model);
    if (!available) {
      warn(`Configured Groq model ${model} is not in the live catalog`);
    } else {
      console.log(`  [OK ] model ${model} is available`);
    }
    if (/qwen.*vl|vision|llama-4|qwen3\.8/i.test(model)) {
      console.log(`  [OK ] ${model} is expected to accept images`);
    } else {
      warn(`${model} may not accept images; use a Groq vision model such as qwen/qwen3.8-27b`);
    }
  } catch (error) {
    mark(false, "API key accepted", error.message);
  }
}

await checkSupabase();
if (provider === "groq") await checkGroq();
else await checkOpenRouter();

console.log("\nResult");
if (problems.length === 0) {
  console.log("  All required checks passed.");
  if (warnings.length) console.log(`  ${warnings.length} warning(s) — review above.`);
  process.exit(0);
}

console.log(`  ${problems.length} problem(s) need attention:`);
for (const problem of problems) console.log(`   - ${problem}`);
console.log("\n  Fix .env.local, apply migrations, then re-run: npm run doctor");
process.exit(1);
