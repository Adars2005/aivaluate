#!/usr/bin/env node
/**
 * Configures hosted Supabase Auth for local + production redirects.
 * Needs SUPABASE_ACCESS_TOKEN (or `supabase login`).
 *
 * Usage: npm run auth:configure
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = process.cwd();
const PRODUCTION_URL = "https://aivaluate-lac.vercel.app";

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

function tokenFromCli() {
  const path = join(homedir(), ".supabase", "access-token");
  return existsSync(path) ? readFileSync(path, "utf8").trim() : "";
}

const env = loadEnv(resolve(ROOT, ".env.local"));
const projectUrl = env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
const token = env.SUPABASE_ACCESS_TOKEN?.trim() || tokenFromCli();
const ref = projectUrl ? new URL(projectUrl).hostname.split(".")[0] : "";

if (!projectUrl || !ref) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL in .env.local first.");
  process.exit(1);
}
if (!token) {
  console.error(
    "No Supabase access token found. Add SUPABASE_ACCESS_TOKEN to .env.local (Account → Access Tokens), then retry.",
  );
  process.exit(1);
}

const redirects = [
  "http://localhost:3000/**",
  "http://127.0.0.1:3000/**",
  `${PRODUCTION_URL}/**`,
  "https://aivaluate-*.vercel.app/**",
].join(",");

const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
  method: "PATCH",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    site_url: PRODUCTION_URL,
    uri_allow_list: redirects,
    external_email_enabled: true,
  }),
});

if (!res.ok) {
  console.error(`[FAIL] Auth config — HTTP ${res.status}`);
  console.error((await res.text()).slice(0, 1500));
  process.exit(1);
}

console.log(`[OK] Supabase Auth site URL → ${PRODUCTION_URL}`);
console.log("[OK] Redirect allow list updated for localhost + Vercel");
