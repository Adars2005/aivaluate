"use client";

import { AppShell } from "@/components/layout/AppShell";
import type { EvaluationSummary } from "@/lib/types";
import { ClipboardList, RefreshCw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

export default function AssignmentsPage() {
  const [items, setItems] = useState<EvaluationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/evaluations?limit=100");
    if (res.ok) {
      const data = await res.json();
      setItems(data?.evaluations ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  const attention = useMemo(
    () => items.filter((item) => item.status !== "ready"),
    [items],
  );

  async function reEvaluate(id: string) {
    if (!window.confirm("Re-evaluate with a new AI call? A separate record will be created.")) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/evaluations/${id}/re-evaluate`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message ?? "Failed");
      window.location.assign(`/mapping/${data.id ?? data.evaluationId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Re-evaluation failed");
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this evaluation and its uploaded pages?")) return;
    setBusyId(id);
    const res = await fetch(`/api/evaluations/${id}`, { method: "DELETE" });
    setBusyId(null);
    if (res.ok) void load();
    else setError("Could not delete this evaluation.");
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-2 py-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-aivaluate-orange">Queue</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.045em]">Assignments</h1>
        <p className="mt-1 text-sm text-gray-500">Evaluations that still need attention.</p>

        {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

        {loading ? (
          <p className="mt-10 text-center text-sm text-gray-400">Loading...</p>
        ) : attention.length === 0 ? (
          <div className="mt-10 rounded-[28px] border border-white/80 bg-white/80 p-10 text-center text-gray-500 shadow-sm backdrop-blur">
            <ClipboardList className="mx-auto mb-3 h-8 w-8 text-aivaluate-green" />
            Everything is evaluated. Nothing needs attention.
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {attention.map((item) => (
              <div key={item.id} className="card-soft card-hover flex flex-wrap items-center gap-3 rounded-2xl p-4">
                <div className="min-w-0 flex-1">
                  <Link href={`/mapping/${item.id}`} className="truncate font-semibold hover:text-aivaluate-orange">{item.title}</Link>
                  <p className="text-xs text-gray-400">{new Date(item.createdAt).toLocaleString()}</p>
                  {item.error && <p className="mt-1 line-clamp-2 text-xs text-red-500">{item.error}</p>}
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">{item.status}</span>
                <button
                  disabled={busyId === item.id}
                  onClick={() => void reEvaluate(item.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold text-aivaluate-orange disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Re-evaluate
                </button>
                <button
                  disabled={busyId === item.id}
                  onClick={() => void remove(item.id)}
                  aria-label="Delete"
                  className="rounded-full p-2 text-gray-400 hover:bg-red-50 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
