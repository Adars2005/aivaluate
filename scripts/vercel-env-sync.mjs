#!/usr/bin/env node
/**
 * Syncs runtime variables from .env.local to the linked Vercel project.
 * Secrets are sent through stdin and never printed.
 *
 * Usage: node scripts/vercel-env-sync.mjs [production-url]
 */
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const ROOT = process.cwd();
const siteUrl = process.argv[2]?.replace(/\/+$/, "");

function loadEnv(path) {
  const values = {};
  if (!existsSync(path)) return values;
  for (const rawLine of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[line.slice(0, eq).trim()] = value;
  }
  return values;
}

const env = loadEnv(resolve(ROOT, ".env.local"));
const names = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "AI_PROVIDER",
  "OPENROUTER_API_KEY",
  "OPENROUTER_MODEL",
  "OPENROUTER_FALLBACK_MODELS",
  "GROQ_API_KEY",
  "GROQ_MODEL",
  "NEXT_PUBLIC_AI_PROVIDER",
  "NEXT_PUBLIC_MAX_LLM_IMAGES",
  "MAX_EVAL_PAGES",
  "MAX_LLM_IMAGES",
  "MAX_LLM_PAYLOAD_BYTES",
  "OPENROUTER_DAILY_LIMIT",
  "SIGNED_URL_TTL_SECONDS",
];

const sensitive = new Set(["SUPABASE_SERVICE_ROLE_KEY", "OPENROUTER_API_KEY", "GROQ_API_KEY"]);
const cli = process.platform === "win32" ? "npx.cmd" : "npx";

function add(name, value, environment, isSensitive) {
  const args = [
    "--yes",
    "vercel@latest",
    "env",
    "add",
    name,
    "--environment",
    environment,
    "--force",
    "--yes",
  ];
  args.push(isSensitive ? "--sensitive" : "--no-sensitive");

  const result = spawnSync(cli, args, {
    cwd: ROOT,
    input: `${value}\n`,
    encoding: "utf8",
    shell: process.platform === "win32",
  });

  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || "").trim().split(/\r?\n/).slice(-3).join(" ");
    throw new Error(`${name} (${environment}) failed: ${detail}`);
  }
  console.log(`[OK] ${name} → ${environment}`);
}

for (const name of names) {
  const value = env[name];
  if (!value) {
    console.log(`[SKIP] ${name} is empty in .env.local`);
    continue;
  }
  add(name, value, "production,preview,development", sensitive.has(name));
}

if (env.NEXT_PUBLIC_SITE_URL && !siteUrl) {
  add("NEXT_PUBLIC_SITE_URL", env.NEXT_PUBLIC_SITE_URL, "development", false);
}

if (siteUrl) {
  add("NEXT_PUBLIC_SITE_URL", siteUrl, "production,preview", false);
}

console.log("\nVercel environment sync complete.");
