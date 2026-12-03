import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { EvaluationDetail } from "@/lib/types";

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 48;

function csvCell(value: unknown) {
  const text = String(value ?? "").replace(/\r?\n/g, " ");
  return /[",]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function safeFileName(name: string) {
  return name.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "evaluation";
}

/** Spreadsheet-friendly export of the cached result. */
export function toCsv(evaluation: EvaluationDetail) {
  const rows: Array<Array<string | number>> = [
    ["Question", "Max Marks", "Awarded Marks", "Status", "Teacher Edited", "Feedback", "Transcribed Answer"],
  ];
  for (const q of evaluation.result?.questions ?? []) {
    rows.push([
      q.displayNumber,
      q.maxMarks,
      q.awardedMarks,
      q.status,
      "",
      q.feedback,
      q.transcribedAnswer,
    ]);
  }
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(evaluation: EvaluationDetail) {
  download(
    new Blob([toCsv(evaluation)], { type: "text/csv;charset=utf-8" }),
    `${safeFileName(evaluation.title)}.csv`,
  );
}

function sanitize(text: string) {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E]/g, "?");
}

/**
 * Text report PDF generated in the browser from cached JSONB. No server work,
 * no extra LLM call, and no source images leave the browser for export.
 */
export async function buildReportPdf(evaluation: EvaluationDetail) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage(A4);
  let y = A4[1] - MARGIN;

  function line(text: string, size = 10, isBold = false, gap = 14) {
    if (y < MARGIN + 40) {
      page = pdf.addPage(A4);
      y = A4[1] - MARGIN;
    }
    page.drawText(sanitize(text), {
      x: MARGIN,
      y,
      size,
      font: isBold ? bold : regular,
      color: rgb(0.1, 0.1, 0.12),
    });
    y -= gap;
  }

  function paragraph(label: string, text: string) {
    if (!text.trim()) return;
    line(`${label}:`, 9, true, 12);
    const maxWidth = A4[0] - MARGIN * 2;
    let current = "";
    for (const word of sanitize(text).split(/\s+/)) {
      const candidate = current ? `${current} ${word}` : word;
      if (regular.widthOfTextAtSize(candidate, 9) > maxWidth && current) {
        line(current, 9, false, 12);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) line(current, 9, false, 12);
  }

  line("aivaluate - Evaluation Report", 18, true, 26);
  line(evaluation.title, 12, true, 20);
  line(`Student: ${evaluation.studentName || "-"}`, 10, false, 15);
  line(`Subject: ${evaluation.subject || "-"}`, 10, false, 15);
  line(`Generated: ${new Date().toLocaleString()}`, 9, false, 15);
  line(`Score: ${evaluation.awarded ?? 0} / ${evaluation.max ?? 0}`, 11, true, 22);

  for (const q of evaluation.result?.questions ?? []) {
    line(`Q${q.displayNumber}  ${q.awardedMarks}/${q.maxMarks}  [${q.status}]`, 10, true, 15);
    paragraph("Question", q.text);
    paragraph("Answer", q.transcribedAnswer);
    paragraph("Feedback", q.feedback);
    y -= 8;
  }

  if ((evaluation.result?.unmatchedAnswers.length ?? 0) > 0) {
    line("Unmapped answers", 11, true, 18);
    for (const item of evaluation.result?.unmatchedAnswers ?? []) {
      paragraph("Text", item.transcribedText);
    }
  }

  line(`Cached result - model: ${evaluation.llmModel || "n/a"}`, 8, false, 12);
  return pdf.save();
}

export async function downloadReportPdf(evaluation: EvaluationDetail) {
  const bytes = await buildReportPdf(evaluation);
  download(new Blob([bytes as BlobPart], { type: "application/pdf" }), `${safeFileName(evaluation.title)}-report.pdf`);
}
