"use client";

import { AppShell } from "@/components/layout/AppShell";
import { AnswerViewer } from "@/components/mapping/AnswerViewer";
import { QuestionCard, UnmatchedCard } from "@/components/mapping/QuestionCard";
import type { EvaluationDetail, ProcessResult, Question } from "@/lib/types";
import { Download, FileDown, FileSpreadsheet, RefreshCw } from "lucide-react";
import { downloadCsv, downloadReportPdf } from "@/lib/export/report";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

export default function MappingPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [evaluation, setEvaluation] = useState<EvaluationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editedIds, setEditedIds] = useState<string[]>([]);
  const [tab, setTab] = useState<"questions" | "answers">("questions");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [page, setPage] = useState(0);
  const [expandAll, setExpandAll] = useState(false);
  const [reEvaluating, setReEvaluating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/evaluations/${params.id}`, { cache: "no-store" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message ?? "Evaluation not found");
      }
      const data = await res.json();
      setEvaluation(data.evaluation ?? null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load evaluation");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const questions = useMemo(() => evaluation?.result?.questions ?? [], [evaluation?.result]);
  const unmatched = useMemo(() => evaluation?.result?.unmatchedAnswers ?? [], [evaluation?.result]);

  useEffect(() => {
    if (!selectedId && questions[0]) {
      setSelectedId(questions[0].id);
      setExpandedId(questions[0].id);
    }
  }, [questions, selectedId]);

  const selection = useMemo(() => {
    const q = questions.find((item) => item.id === selectedId);
    if (q) return { kind: "question" as const, item: q };
    const u = unmatched.find((item) => item.id === selectedId);
    if (u) return { kind: "unmatched" as const, item: u };
    return null;
  }, [questions, unmatched, selectedId]);

  const answerPages = useMemo(
    () => (evaluation?.pages ?? []).filter((p) => p.kind === "marksheet").map((p) => p.url),
    [evaluation],
  );

  async function editMarks(question: Question, value: number) {
    if (!evaluation?.result) return;
    const result: ProcessResult = JSON.parse(JSON.stringify(evaluation.result));
    const target = result.questions.find((q) => q.id === question.id);
    if (!target) return;
    target.awardedMarks = value;
    if (value === 0) target.status = "unanswered";
    else if (value >= target.maxMarks) target.status = "correct";
    else target.status = "partial";
    result.overall.awarded = result.questions.reduce((sum, q) => sum + q.awardedMarks, 0);

    const res = await fetch(`/api/evaluations/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result }),
    });
    if (!res.ok) return;
    setEvaluation((prev) => (prev ? { ...prev, result, awarded: result.overall.awarded } : prev));
    setEditedIds((prev) => (prev.includes(question.id) ? prev : [...prev, question.id]));
  }

  async function reEvaluate() {
    if (!window.confirm("Re-evaluate with a new AI call? A separate evaluation record will be created; this one stays unchanged.")) return;
    setReEvaluating(true);
    try {
      const res = await fetch(`/api/evaluations/${params.id}/re-evaluate`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Re-evaluation failed");
      router.push(`/mapping/${data.id ?? data.evaluationId}`);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Re-evaluation failed");
    } finally {
      setReEvaluating(false);
    }
  }

  if (loading) {
    return (
      <AppShell collapsed>
        <div className="rounded-[28px] bg-white p-10 text-center text-gray-500">Loading evaluation...</div>
      </AppShell>
    );
  }

  if (!evaluation) {
    return (
      <AppShell collapsed>
        <div className="rounded-[28px] bg-white p-10 text-center">
          <p className="text-gray-600">{loadError ?? "This evaluation was not found."}</p>
          <button
            className="mt-4 rounded-full bg-aivaluate-charcoal px-5 py-2 text-sm text-white"
            onClick={() => router.push("/library")}
          >
            Back to library
          </button>
        </div>
      </AppShell>
    );
  }

  function pickQuestion(id: string) {
    setSelectedId(id);
    setExpandedId((prev) => (prev === id && !expandAll ? null : id));
    setTab("answers");
  }

  const questionList = (
    <div className="flex h-full min-h-[calc(100vh-130px)] flex-col rounded-[28px] bg-white p-3 lg:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold lg:text-base">{evaluation.title}</h2>
          <p className="text-xs text-gray-500">
            {[evaluation.studentName, evaluation.subject].filter(Boolean).join(" • ") || `${evaluation.pageCount} pages`}
          </p>
        </div>
        <button
          disabled={reEvaluating}
          onClick={() => void reEvaluate()}
          className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold text-aivaluate-orange disabled:opacity-50"
          title="Creates a new evaluation with a fresh AI call"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${reEvaluating ? "animate-spin" : ""}`} />
          {reEvaluating ? "Re-evaluating..." : "Re-evaluate"}
        </button>
        <button
          className="hidden text-sm text-gray-500 lg:inline"
          onClick={() => {
            setExpandAll((v) => !v);
            setExpandedId(questions[0]?.id ?? null);
          }}
        >
          {expandAll ? "Collapse All" : "Expand All"}
        </button>
      </div>
      <div className="mb-4 hidden rounded-2xl bg-gray-50 px-4 py-3 text-sm lg:block">
        <p className="font-semibold">{evaluation.awarded ?? 0}/{evaluation.max ?? 0}</p>
        <p className="mt-1 text-gray-600">{evaluation.result?.overall.summary}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            onClick={() => downloadCsv(evaluation)}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-gray-600"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            onClick={() => void downloadReportPdf(evaluation)}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-gray-600"
          >
            <FileDown className="h-3.5 w-3.5" /> PDF report
          </button>
          {evaluation.documentUrl && (
            <a href={evaluation.documentUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-aivaluate-orange">
              <Download className="h-3.5 w-3.5" /> Original PDF
            </a>
          )}
        </div>
      </div>
      {evaluation.status === "failed" && (
        <p className="mb-3 rounded-xl bg-red-50 p-3 text-xs text-red-600">Evaluation failed: {evaluation.error}</p>
      )}
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {questions.map((q) => (
          <QuestionCard
            key={q.id}
            question={q}
            selected={selectedId === q.id}
            expanded={expandAll || expandedId === q.id}
            edited={editedIds.includes(q.id)}
            onSelect={() => pickQuestion(q.id)}
            onEditMarks={(value) => editMarks(q, value)}
          />
        ))}
        {unmatched.map((item) => (
          <UnmatchedCard
            key={item.id}
            item={item}
            selected={selectedId === item.id}
            onSelect={() => {
              setSelectedId(item.id);
              setTab("answers");
            }}
          />
        ))}
      </div>
    </div>
  );

  const answerPane = (
    <div className="flex h-full flex-col">
      <div className="mb-3 hidden items-center justify-between lg:flex">
        <h2 className="text-lg font-bold">Marksheet</h2>
      </div>
      <AnswerViewer
        pages={answerPages}
        selection={selection}
        zoom={zoom}
        setZoom={setZoom}
        page={page}
        setPage={setPage}
        onImageError={() => void load()}
      />
    </div>
  );

  return (
    <AppShell collapsed>
      <div className="mb-3 flex rounded-full bg-white p-1 shadow-sm lg:hidden">
        <button
          className={`flex-1 rounded-full py-2 text-sm font-semibold ${tab === "questions" ? "bg-aivaluate-charcoal text-white" : "text-gray-500"}`}
          onClick={() => setTab("questions")}
        >
          Questions
        </button>
        <button
          className={`flex-1 rounded-full py-2 text-sm font-semibold ${tab === "answers" ? "bg-aivaluate-charcoal text-white" : "text-gray-500"}`}
          onClick={() => setTab("answers")}
        >
          Marksheet
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:items-stretch">
        <div className={tab === "questions" ? "block" : "hidden lg:block"}>{questionList}</div>
        <div className={tab === "answers" ? "block" : "hidden lg:block"}>{answerPane}</div>
      </div>
    </AppShell>
  );
}
