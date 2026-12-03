#!/usr/bin/env node
/**
 * Applies supabase/migrations/*.sql to the linked hosted project using the
 * Supabase Management API. Needs a Supabase access token, either in
 * .env.local as SUPABASE_ACCESS_TOKEN or from `supabase login`.
 *
 * Usage: npm run db:apply
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = process.cwd();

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
    "No Supabase access token found. Run `npx supabase login` (or add SUPABASE_ACCESS_TOKEN to .env.local), then retry.",
  );
  process.exit(1);
}

const migrationsDir = resolve(ROOT, "supabase", "migrations");
const files = readdirSync(migrationsDir)
  .filter((name) => name.endsWith(".sql"))
  .sort();

if (files.length === 0) {
  console.error("No migrations found in supabase/migrations.");
  process.exit(1);
}

console.log(`\nApplying ${files.length} migration(s) to ${ref}\n`);

for (const file of files) {
  const sql = readFileSync(resolve(migrationsDir, file), "utf8");
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: sql }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error(`[FAIL] ${file} — HTTP ${res.status}`);
    console.error(body.slice(0, 1500));
    process.exit(1);
  }

  const rows = await res.json().catch(() => []);
  console.log(`[OK] ${file}${Array.isArray(rows) ? ` (${rows.length} row${rows.length === 1 ? "" : "s"})` : ""}`);
}

console.log("\nMigrations applied. Run `npm run doctor` to verify tables and storage.\n");
