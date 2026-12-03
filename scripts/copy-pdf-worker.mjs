import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url)).replace(/[\\/]scripts$/, "");
const source = join(root, "node_modules", "pdfjs-dist", "build", "pdf.worker.min.mjs");
const destination = join(root, "public", "pdf", "pdf.worker.min.mjs");

if (!existsSync(source)) {
  console.warn("[aivaluate] pdf.js worker not found; run npm install first.");
  process.exit(0);
}

mkdirSync(dirname(destination), { recursive: true });
copyFileSync(source, destination);
console.log("[aivaluate] pdf.js worker copied to public/pdf/pdf.worker.min.mjs");
