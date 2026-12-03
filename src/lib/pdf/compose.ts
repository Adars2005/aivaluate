import type { AnswerRegion, SheetCell, SheetMap } from "@/lib/types";

const CELL_WIDTH = 1200;
const CELL_HEIGHT = 1600;

/** Build composite LLM sheets when a marksheet has more pages than MAX_LLM_IMAGES. */
export async function buildLlmSheets(
  pages: string[],
  maxImages = 20,
  maxPages = 60,
): Promise<{ sheets: string[]; sheetMap: SheetMap }> {
  if (pages.length > maxPages) {
    throw new Error(`This marksheet has ${pages.length} pages. The AI evaluation limit is ${maxPages} pages.`);
  }
  if (pages.length <= maxImages) return { sheets: [], sheetMap: { sheets: [] } };

  const perSheet = Math.ceil(pages.length / maxImages);
  const cols = Math.ceil(Math.sqrt(perSheet));
  const rows = Math.ceil(perSheet / cols);
  const sheets: string[] = [];
  const map: SheetCell[][] = [];

  for (let s = 0; s * maxImages < pages.length; s++) {
    const slice = pages.slice(s * maxImages, (s + 1) * maxImages);
    const canvas = document.createElement("canvas");
    canvas.width = cols * CELL_WIDTH;
    canvas.height = rows * CELL_HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas not supported");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cells: SheetCell[] = [];
    for (let c = 0; c < slice.length; c++) {
      const img = await loadImage(slice[c]);
      const col = c % cols;
      const row = Math.floor(c / cols);
      const left = col * CELL_WIDTH;
      const top = row * CELL_HEIGHT;
      const scale = Math.min((CELL_WIDTH - 32) / img.width, (CELL_HEIGHT - 32) / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      const x = left + (CELL_WIDTH - w) / 2;
      const y = top + (CELL_HEIGHT - h) / 2;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(left, top, CELL_WIDTH, CELL_HEIGHT);
      ctx.drawImage(img, x, y, w, h);
      ctx.fillStyle = "#1f2937";
      ctx.font = "bold 28px sans-serif";
      ctx.fillText(`Page ${s * maxImages + c + 1}`, left + 16, top + 36);

      cells.push({
        pageIndex: s * maxImages + c,
        x: left / canvas.width,
        y: top / canvas.height,
        width: CELL_WIDTH / canvas.width,
        height: CELL_HEIGHT / canvas.height,
      });
    }
    sheets.push(canvas.toDataURL("image/jpeg", 0.82));
    map.push(cells);
  }

  return { sheets, sheetMap: { sheets: map } };
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read page image"));
    img.src = src;
  });
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Convert regions returned against composite sheets back to original page
 * coordinates. The LLM sees sheets; the reviewer sees original pages.
 */
export function mapSheetRegions(regions: AnswerRegion[], sheetMap: SheetMap): AnswerRegion[] {
  if (!sheetMap.sheets.length) return regions;

  return regions.flatMap((region) => {
    const cells = sheetMap.sheets[region.pageIndex];
    if (!cells) return [];
    const cx = region.x + region.width / 2;
    const cy = region.y + region.height / 2;
    const cell =
      cells.find(
        (c) => cx >= c.x && cx <= c.x + c.width && cy >= c.y && cy <= c.y + c.height,
      ) ??
      cells.find(
        (c) => region.x >= c.x && region.y >= c.y && region.x <= c.x + c.width && region.y <= c.y + c.height,
      );
    if (!cell) return [];

    const x = clamp01((region.x - cell.x) / cell.width);
    const y = clamp01((region.y - cell.y) / cell.height);
    const width = clamp01(region.width / cell.width);
    const height = clamp01(region.height / cell.height);
    if (width < 0.02 || height < 0.02) return [];
    return [{ ...region, pageIndex: cell.pageIndex, x, y, width, height }];
  });
}
