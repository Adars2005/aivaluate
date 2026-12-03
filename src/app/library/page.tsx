"use client";

import { AppShell } from "@/components/layout/AppShell";
import type { EvaluationSummary } from "@/lib/types";
import { FileText, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

export default function LibraryPage() {
  const router = useRouter();
  const [items, setItems] = useState<EvaluationSummary[]>([]);
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (q) params.set("q", q);
      if (subject) params.set("subject", subject);
      const res = await fetch(`/api/evaluations?${params}`);
      if (!res.ok) throw new Error("Could not load history");
      const data = await res.json();
      setItems(data.evaluations ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load history");
    } finally {
      setLoading(false);
    }
  }, [q, subject]);

  useEffect(() => {
    const preset = new URLSearchParams(window.location.search).get("subject");
    if (preset) setSubject(preset.slice(0, 80));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function remove(id: string) {
    if (!window.confirm("Delete this evaluation and its uploaded pages? This cannot be undone.")) return;
    const res = await fetch(`/api/evaluations/${id}`, { method: "DELETE" });
    if (res.ok) void load();
    else setError("Could not delete this evaluation.");
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-2 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-aivaluate-orange">Archive</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.045em]">My Library</h1>
            <p className="mt-1 text-sm text-gray-500">All your evaluations, stored in your account — not just this device.</p>
          </div>
          <Link href="/" className="brand-gradient glow-orange rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5">
            New evaluation
          </Link>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <div className="card-soft flex flex-1 items-center gap-2 rounded-2xl px-4 py-2.5">
            <Search className="h-4 w-4 text-gray-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search title or student"
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Filter by subject"
            className="card-soft w-full rounded-2xl px-4 py-3 text-sm outline-none sm:w-52"
          />
        </div>

        {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

        {loading ? (
          <p className="mt-10 text-center text-sm text-gray-400">Loading...</p>
        ) : items.length === 0 ? (
          <div className="mt-10 rounded-[28px] border border-white/80 bg-white/80 p-10 text-center text-gray-500 shadow-sm backdrop-blur">
            No evaluations yet.{" "}
            <Link href="/" className="font-medium text-aivaluate-orange">Upload a marksheet</Link>.
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {items.map((item) => (
              <div key={item.id} className="card-soft card-hover flex items-center gap-4 rounded-2xl p-4 text-left">
                <button
                  onClick={() => router.push(`/mapping/${item.id}`)}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500"
                  aria-label="Open evaluation"
                >
                  <FileText className="h-6 w-6" />
                </button>
                <button onClick={() => router.push(`/mapping/${item.id}`)} className="min-w-0 flex-1 text-left">
                  <p className="truncate font-semibold">{item.title}</p>
                  <p className="truncate text-sm text-gray-500">
                    {[item.studentName, item.subject].filter(Boolean).join(" • ") || `${item.pageCount} pages`}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    {new Date(item.createdAt).toLocaleString()} • {item.awarded ?? 0}/{item.max ?? 0}
                  </p>
                </button>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.status === "ready" ? "bg-green-50 text-green-700" : item.status === "failed" ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-700"}`}>
                  {item.status}
                </span>
                {item.error && <span className="hidden max-w-40 truncate text-xs text-red-500 lg:inline" title={item.error}>{item.error}</span>}
                <button onClick={() => remove(item.id)} aria-label="Delete evaluation" className="rounded-full p-2 text-gray-400 hover:bg-red-50 hover:text-red-500">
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
