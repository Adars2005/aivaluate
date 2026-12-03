"use client";

import { AppShell } from "@/components/layout/AppShell";
import { MarksheetScanner } from "@/components/scanner/MarksheetScanner";
import { ExtractingOverlay } from "@/components/processing/ExtractingOverlay";
import { EmptyDropzone, FileCard } from "@/components/upload/Dropzone";
import { Hero } from "@/components/upload/Hero";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { dataUrlToBlob } from "@/lib/pdf/image";
import { prepareUpload } from "@/lib/pdf/rasterize";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { PageDescriptor, PreparedFile, SheetMap } from "@/lib/types";
import { ArrowRight, BadgeCheck, BrainCircuit, Camera, FileUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type Mode = "marksheet" | "both";

export default function UploadPage() {
  const router = useRouter();
  const { user } = useCurrentUser();
  const marksheetRef = useRef<HTMLInputElement>(null);
  const questionRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<Mode>("marksheet");
  const [marksheet, setMarksheet] = useState<PreparedFile | null>(null);
  const [question, setQuestion] = useState<PreparedFile | null>(null);
  const [title, setTitle] = useState("");
  const [studentName, setStudentName] = useState("");
  const [subject, setSubject] = useState("");
  const [consent, setConsent] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("Uploading...");
  const [error, setError] = useState<string | null>(null);

  const ready = Boolean(marksheet && consent && (mode === "marksheet" || question));
  const consentAlreadyGiven = Boolean(user?.consentAcceptedAt);

  async function onFile(kind: "marksheet" | "question", file?: File) {
    if (!file) return;
    setError(null);
    try {
      const prepared = await prepareUpload(file);
      if (kind === "marksheet") setMarksheet(prepared);
      else setQuestion(prepared);
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, ""));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read file");
    }
  }

  async function scanComplete(file: File) {
    setScannerOpen(false);
    setError(null);
    try {
      const prepared = await prepareUpload(file);
      setMarksheet(prepared);
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, ""));
      setMode("marksheet");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read scanned PDF");
    }
  }

  async function uploadBlob(path: string, token: string, blob: Blob) {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.storage
      .from("marksheets")
      .uploadToSignedUrl(path, token, blob, { upsert: true });
    if (error) throw new Error(`Upload failed for ${path.split("/").pop()}: ${error.message}`);
  }

  async function evaluate() {
    if (!ready || !marksheet || !user) return;
    setBusy(true);
    setBusyLabel("Uploading pages...");
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const auth = await supabase.auth.getUser();
      const uid = auth.data.user?.id;
      if (!uid) throw new Error("Your session expired. Please sign in again.");
      const id = crypto.randomUUID();
      const prefix = `users/${uid}/${id}/`;
      const files: PreparedFile[] = mode === "both" && question ? [marksheet, question] : [marksheet];
      const kinds = mode === "both" && question ? (["marksheet", "question"] as const) : (["marksheet"] as const);

      const descriptors: PageDescriptor[] = [];
      const llmPaths: string[] = [];
      const signRequests: Array<{ path: string; contentType: string; size: number }> = [];
      const blobs = new Map<string, Blob>();

      files.forEach((file, fileIndex) => {
        const kind = kinds[fileIndex];
        file.pages.forEach((page, i) => {
          const path = `${prefix}pages/${kind}-${i}.jpg`;
          const llmPath = `${prefix}llm/${kind}-${i}.jpg`;
          descriptors.push({ pageIndex: i, kind, storagePath: path, llmStoragePath: llmPath });
          signRequests.push({ path, contentType: "image/jpeg", size: dataUrlToBlob(page).size });
          blobs.set(path, dataUrlToBlob(page));
        });

        // Keep a per-page LLM copy so re-evaluate and delete work even when the
        // request itself uses composite sheets.
        file.llmPages.forEach((llmPage, i) => {
          const llmPath = `${prefix}llm/${kind}-${i}.jpg`;
          signRequests.push({ path: llmPath, contentType: "image/jpeg", size: dataUrlToBlob(llmPage).size });
          blobs.set(llmPath, dataUrlToBlob(llmPage));
        });

        const sheets = kind === "marksheet" ? file.llmSheets : [];
        if (sheets.length) {
          sheets.forEach((sheet, i) => {
            const path = `${prefix}sheets/${kind}-sheet-${i}.jpg`;
            llmPaths.push(path);
            signRequests.push({ path, contentType: "image/jpeg", size: dataUrlToBlob(sheet).size });
            blobs.set(path, dataUrlToBlob(sheet));
          });
        } else {
          file.llmPages.forEach((_, i) => llmPaths.push(`${prefix}llm/${kind}-${i}.jpg`));
        }

        if (file.original) {
          const path = `${prefix}${kind === "marksheet" ? "original.pdf" : "question.pdf"}`;
          signRequests.push({ path, contentType: "application/pdf", size: file.original.size });
          blobs.set(path, file.original);
        }
      });

      const draftRes = await fetch("/api/evaluations/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          title: title.trim() || marksheet.name.replace(/\.[^.]+$/, ""),
          studentName: studentName.trim() || null,
          subject: subject.trim() || null,
          sourceType: mode === "both" ? "both" : marksheet.original?.type === "application/pdf" ? "marksheet" : "scan",
          pageCount: marksheet.pageCount,
          documentPath: blobs.has(`${prefix}original.pdf`) ? `${prefix}original.pdf` : null,
          questionDocumentPath: blobs.has(`${prefix}question.pdf`) ? `${prefix}question.pdf` : null,
          sheetMap: (marksheet.sheetMap.sheets.length ? marksheet.sheetMap : null) as SheetMap | null,
        }),
      });
      if (!draftRes.ok) {
        const data = await draftRes.json();
        throw new Error(data.error?.message ?? "Could not create evaluation");
      }

      const signRes = await fetch("/api/uploads/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ evaluationId: id, files: signRequests }),
      });
      if (!signRes.ok) {
        const data = await signRes.json();
        throw new Error(data.error?.message ?? "Could not sign uploads");
      }
      const { files: signed } = (await signRes.json()) as {
        files: Array<{ path: string; token: string }>;
      };

      let uploaded = 0;
      for (const item of signed) {
        const blob = blobs.get(item.path);
        if (!blob) continue;
        await uploadBlob(item.path, item.token, blob);
        uploaded += 1;
        setBusyLabel(`Uploading pages... ${uploaded}/${signed.length}`);
      }

      // Persist page rows before evaluating so the review page can find them.
      const pagesRes = await fetch(`/api/evaluations/${id}/pages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pages: descriptors }),
      });
      if (!pagesRes.ok) {
        const data = await pagesRes.json();
        throw new Error(data.error?.message ?? "Could not save page list");
      }

      setBusyLabel("Evaluating with AI (one call)...");
      const evalRes = await fetch("/api/evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, consent, pages: descriptors, llmPaths }),
      });
      if (!evalRes.ok) {
        const data = await evalRes.json();
        throw new Error(data.error?.message ?? "Evaluation failed");
      }
      router.push(`/mapping/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  if (busy) {
    return (
      <AppShell>
        <ExtractingOverlay label={busyLabel} />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-0 pb-8 pt-5 sm:px-2 lg:pt-10">
        <h1 className="mx-auto max-w-4xl px-3 text-center text-3xl font-extrabold leading-tight tracking-[-0.045em] lg:px-0 lg:text-[44px]">
          Scan or upload a <span className="brand-text">marksheet</span>
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-relaxed text-gray-500">
          Capture high-resolution pages in the app, make a multi-page PDF, or upload one from your
          computer. AI maps every answer and suggests marks with evidence.
        </p>

        {!scannerOpen && <Hero />}

        {scannerOpen ? (
          <MarksheetScanner onComplete={scanComplete} onCancel={() => setScannerOpen(false)} />
        ) : (
          <>
            <div className="mx-auto mb-5 flex w-fit rounded-full border border-white/80 bg-white/80 p-1 shadow-[0_10px_30px_-14px_rgba(16,24,40,0.25)] backdrop-blur">
              <button
                className={`rounded-full px-5 py-2 text-sm font-semibold transition ${mode === "marksheet" ? "brand-gradient text-white shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
                onClick={() => setMode("marksheet")}
              >
                Marksheet only
              </button>
              <button
                className={`rounded-full px-5 py-2 text-sm font-semibold transition ${mode === "both" ? "brand-gradient text-white shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
                onClick={() => setMode("both")}
              >
                Question + Answer
              </button>
            </div>

            <input
              ref={marksheetRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => onFile("marksheet", e.target.files?.[0])}
            />
            <input
              ref={questionRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => onFile("question", e.target.files?.[0])}
            />

            {mode === "marksheet" && (
              <div className="card-soft mx-auto grid max-w-3xl gap-3 rounded-[28px] p-3 lg:p-4">
                {marksheet ? (
                  <FileCard file={marksheet} onRemove={() => setMarksheet(null)} />
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <EmptyDropzone
                      labelRest="Upload"
                      labelAccent="Marksheet PDF"
                      onPick={() => marksheetRef.current?.click()}
                      onDropFile={(f) => onFile("marksheet", f)}
                    />
                    <button
                      onClick={() => setScannerOpen(true)}
                      className="dashed-drop flex min-h-[128px] flex-col items-center justify-center rounded-3xl bg-white px-6 py-6 text-center transition hover:bg-orange-50 sm:min-h-[168px]"
                    >
                      <Camera className="mb-3 h-8 w-8 text-aivaluate-orange" />
                      <p className="text-[15px] font-semibold">Scan with <span className="text-aivaluate-orange">camera</span></p>
                      <p className="mt-2 text-xs text-gray-400">Any number of pages</p>
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode === "both" && (
              <div className="card-soft mx-auto grid max-w-3xl gap-3 rounded-[28px] p-3 md:grid-cols-2 lg:p-4">
                {question ? (
                  <FileCard file={question} onRemove={() => setQuestion(null)} />
                ) : (
                  <EmptyDropzone labelRest="Upload" labelAccent="Question Paper" onPick={() => questionRef.current?.click()} onDropFile={(f) => onFile("question", f)} />
                )}
                {marksheet ? (
                  <FileCard file={marksheet} onRemove={() => setMarksheet(null)} />
                ) : (
                  <EmptyDropzone labelRest="Upload" labelAccent="Answer Sheet" onPick={() => marksheetRef.current?.click()} onDropFile={(f) => onFile("marksheet", f)} />
                )}
              </div>
            )}

            <div className="card-soft mx-auto mt-5 grid max-w-3xl gap-3 rounded-[28px] p-4 sm:grid-cols-3">
              <Field label="Title" value={title} onChange={setTitle} placeholder="Class 10 Maths — Unit Test" />
              <Field label="Student" value={studentName} onChange={setStudentName} placeholder="Optional" />
              <Field label="Subject" value={subject} onChange={setSubject} placeholder="Optional" />
            </div>

            <label className="mx-auto mt-5 flex max-w-3xl items-start gap-3 rounded-2xl border border-white/80 bg-white/80 p-4 text-sm text-gray-600 shadow-sm backdrop-blur">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-aivaluate-orange" />
              <span>
                I understand the page images are sent to our configured AI provider (OpenRouter or Groq) for evaluation.
                Some free providers may log prompts; do not upload sensitive personal data.{" "}
                <strong>{consentAlreadyGiven ? "You have accepted this before." : "Required before the first evaluation."}</strong>
              </span>
            </label>

            {error && <p className="mx-auto mt-4 max-w-xl text-center text-sm text-red-500">{error}</p>}

            <div className="mt-6 flex flex-col items-center lg:mt-8">
              <button
                type="button"
                disabled={!ready}
                onClick={evaluate}
                className={`inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold text-white transition ${ready ? "brand-gradient glow-orange hover:-translate-y-0.5" : "cursor-not-allowed bg-gray-300"}`}
              >
                <FileUp className="h-4 w-4" />
                Evaluate marksheet
                <ArrowRight className="h-4 w-4" />
              </button>
              <p className="mt-4 max-w-md text-center text-xs leading-relaxed text-gray-500">
                The result is cached in your account. Viewing it later costs no AI tokens.
              </p>
            </div>

            <div className="mx-auto mt-8 grid max-w-3xl gap-2 sm:grid-cols-3">
              {[
                { icon: Camera, title: "Scan or upload", body: "Camera pages, images, or a local PDF." },
                { icon: BrainCircuit, title: "AI maps answers", body: "Questions, responses, and evidence." },
                { icon: BadgeCheck, title: "Review & export", body: "Override marks, export PDF or CSV." },
              ].map((step, index) => (
                <div key={step.title} className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/60 px-4 py-3 backdrop-blur">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-aivaluate-peach text-aivaluate-orange">
                    <step.icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-aivaluate-charcoal">
                      {index + 1}. {step.title}
                    </p>
                    <p className="text-[11px] text-gray-500">{step.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-gray-500">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-2 w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-aivaluate-orange focus:ring-4 focus:ring-orange-100"
      />
    </label>
  );
}
