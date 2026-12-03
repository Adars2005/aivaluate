import type { PreparedFile } from "@/lib/types";
import { buildLlmSheets } from "@/lib/pdf/compose";

/** Uploads go straight to Storage, so the 10MB/12-page/1100px caps are gone. */
export const MAX_FILE_BYTES = 100 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
export const MAX_EVAL_PAGES = 60;
const ORIGINAL_MAX_EDGE = 4000;
const ORIGINAL_QUALITY = 0.85;
const LLM_MAX_EDGE = 1600;
const LLM_QUALITY = 0.72;

/** Must match the active provider's per-request image limit. */
function publicImageLimit() {
  const configured = Number(process.env.NEXT_PUBLIC_MAX_LLM_IMAGES);
  if (Number.isFinite(configured) && configured >= 1) return Math.floor(configured);
  return process.env.NEXT_PUBLIC_AI_PROVIDER === "groq" ? 3 : 20;
}

const ALLOWED = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg",
]);

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes}B`;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)}MB`;
  return `${Math.round(bytes / 1024)}KB`;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read image"));
    img.src = src;
  });
}

function drawToDataUrl(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxEdge: number,
  quality: number,
) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

async function rasterizePdf(file: File): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist");
  // Bundled at build time by scripts/copy-pdf-worker.mjs — no CDN dependency.
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  if (doc.numPages > MAX_EVAL_PAGES) {
    throw new Error(`The AI evaluation limit is ${MAX_EVAL_PAGES} pages. Please split the PDF.`);
  }
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(ORIGINAL_MAX_EDGE / Math.max(base.width, base.height), 3);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas not supported");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    pages.push(canvas.toDataURL("image/jpeg", ORIGINAL_QUALITY));
  }
  return pages;
}

async function optimizeForLlm(original: string) {
  const img = await loadImage(original);
  return drawToDataUrl(img, img.naturalWidth, img.naturalHeight, LLM_MAX_EDGE, LLM_QUALITY);
}

export async function prepareUpload(file: File): Promise<PreparedFile> {
  const type = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "");
  const isPdf = type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  const isImage = ALLOWED.has(type) && !isPdf;
  if (!isPdf && !isImage) throw new Error("Upload a PDF or an image (JPG, PNG, WebP)");
  if (file.size > (isPdf ? MAX_FILE_BYTES : MAX_IMAGE_BYTES)) {
    throw new Error(`${isPdf ? "PDF" : "Image"} must be ${isPdf ? 100 : 25}MB or smaller`);
  }

  let pages: string[];
  if (isPdf) pages = await rasterizePdf(file);
  else {
    const src = URL.createObjectURL(file);
    try {
      const img = await loadImage(src);
      pages = [drawToDataUrl(img, img.naturalWidth, img.naturalHeight, ORIGINAL_MAX_EDGE, ORIGINAL_QUALITY)];
    } finally {
      URL.revokeObjectURL(src);
    }
  }

  const llmPages: string[] = [];
  for (const page of pages) llmPages.push(await optimizeForLlm(page));
  const { sheets, sheetMap } = await buildLlmSheets(llmPages, publicImageLimit(), MAX_EVAL_PAGES);

  return {
    name: file.name,
    size: file.size,
    type: isPdf ? "application/pdf" : type,
    pageCount: pages.length,
    pages,
    llmPages,
    llmSheets: sheets,
    sheetMap,
    original: file,
  };
}
