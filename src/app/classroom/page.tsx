"use client";

import { AppShell } from "@/components/layout/AppShell";
import type { EvaluationSummary } from "@/lib/types";
import { BookOpen, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type SubjectGroup = { name: string; count: number; average: number; last: string };

export default function ClassroomPage() {
  const [items, setItems] = useState<EvaluationSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetch("/api/evaluations?limit=100")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setItems(data?.evaluations ?? []))
      .finally(() => setLoading(false));
  }, []);

  const groups = useMemo<SubjectGroup[]>(() => {
    const map = new Map<string, EvaluationSummary[]>();
    for (const item of items) {
      const key = item.subject?.trim() || "General";
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return [...map.entries()]
      .map(([name, rows]) => {
        const scored = rows.filter((r) => r.max && r.max > 0);
        return {
          name,
          count: rows.length,
          average: scored.length
            ? Math.round(scored.reduce((sum, r) => sum + ((r.awarded ?? 0) / (r.max ?? 1)) * 100, 0) / scored.length)
            : 0,
          last: rows[0]?.createdAt ?? "",
        };
      })
      .sort((a, b) => b.count - a.count);
  }, [items]);

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-2 py-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-aivaluate-orange">Groups</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.045em]">My Classroom</h1>
        <p className="mt-1 text-sm text-gray-500">Your evaluations grouped by subject.</p>

        {loading ? (
          <p className="mt-10 text-center text-sm text-gray-400">Loading...</p>
        ) : groups.length === 0 ? (
          <div className="mt-10 rounded-[28px] border border-white/80 bg-white/80 p-10 text-center text-gray-500 shadow-sm backdrop-blur">
            No evaluations yet. <Link href="/" className="font-medium text-aivaluate-orange">Upload a marksheet</Link>.
          </div>
        ) : (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {groups.map((group) => (
              <Link
                key={group.name}
                href={`/library?subject=${encodeURIComponent(group.name)}`}
                className="card-soft card-hover rounded-2xl p-5"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-aivaluate-peach text-aivaluate-orange">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-gray-300" />
                </div>
                <h2 className="mt-4 font-bold tracking-[-0.02em]">{group.name}</h2>
                <p className="mt-1 text-sm text-gray-500">{group.count} evaluation{group.count === 1 ? "" : "s"}</p>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-gray-100">
                  <div className="brand-gradient h-full rounded-full" style={{ width: `${group.average}%` }} />
                </div>
                <p className="mt-2 text-xs text-gray-400">Average {group.average}%</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
