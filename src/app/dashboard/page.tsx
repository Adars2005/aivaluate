"use client";

import { AppShell } from "@/components/layout/AppShell";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import type { EvaluationSummary } from "@/lib/types";
import { ArrowRight, BrainCircuit, FileCheck2, Layers3, Sparkles, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function DashboardPage() {
  const { user } = useCurrentUser();
  const [items, setItems] = useState<EvaluationSummary[]>([]);
  const [callsToday, setCallsToday] = useState<number | null>(null);
  const [dailyLimit, setDailyLimit] = useState(50);

  useEffect(() => {
    void fetch("/api/evaluations?limit=100").then((r) => (r.ok ? r.json() : null)).then((d) => setItems(d?.evaluations ?? []));
    void fetch("/api/usage").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (d) {
        setCallsToday(d.callsToday);
        setDailyLimit(d.dailyLimit);
      }
    });
  }, []);

  const ready = items.filter((i) => i.status === "ready");
  const scored = ready.filter((i) => i.max && i.max > 0);
  const average = scored.length
    ? Math.round((scored.reduce((sum, i) => sum + ((i.awarded ?? 0) / (i.max ?? 1)) * 100, 0) / scored.length))
    : 0;
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const thisWeek = items.filter((i) => new Date(i.createdAt).getTime() > weekAgo).length;
  const firstName = user?.displayName?.trim().split(/\s+/)[0];

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-2 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-aivaluate-orange">Workspace</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.045em]">
              {firstName ? `Welcome back, ${firstName}.` : "Dashboard"}
            </h1>
            <p className="mt-1 text-sm text-gray-500">Your grading activity, all in one place.</p>
          </div>
          <Link
            href="/"
            className="brand-gradient glow-orange inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5"
          >
            <Sparkles className="h-4 w-4" />
            New evaluation
          </Link>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat icon={FileCheck2} label="Evaluations" value={String(items.length)} tone="orange" />
          <Stat icon={TrendingUp} label="Average score" value={`${average}%`} tone="green" />
          <Stat icon={Layers3} label="This week" value={String(thisWeek)} tone="indigo" />
          <Stat icon={Sparkles} label="AI calls today" value={callsToday === null ? "—" : `${callsToday}/${dailyLimit}`} tone="cyan" />
        </div>

        <div className="dark-mesh relative mt-6 overflow-hidden rounded-[28px] p-6 text-white shadow-[0_24px_70px_-30px_rgba(11,16,32,0.7)] sm:p-7">
          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">
                <BrainCircuit className="h-3.5 w-3.5 text-orange-300" />
                Your next step
              </div>
              <h2 className="mt-4 text-2xl font-extrabold tracking-[-0.045em] sm:text-3xl">
                Turn a stack of answer sheets into a reviewable result.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/50">
                Scan any number of pages, run one AI pass, then approve or override every mark with evidence.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-aivaluate-charcoal transition hover:bg-orange-50"
            >
              Scan a marksheet
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold tracking-[-0.03em]">Recent evaluations</h2>
            <p className="text-xs text-gray-500">Cached results cost zero tokens to reopen.</p>
          </div>
          <Link href="/library" className="inline-flex items-center gap-1 text-sm font-semibold text-aivaluate-orange">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-3 space-y-2">
          {items.slice(0, 5).map((item) => (
            <Link
              key={item.id}
              href={`/mapping/${item.id}`}
              className="card-soft card-hover flex items-center justify-between rounded-2xl p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-aivaluate-peach text-aivaluate-orange">
                  <FileCheck2 className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-bold tracking-[-0.02em]">{item.title}</p>
                  <p className="text-xs text-gray-400">{new Date(item.createdAt).toLocaleString()}</p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-gray-50 px-3 py-1 text-sm font-bold text-aivaluate-charcoal">
                {item.awarded ?? 0}/{item.max ?? 0}
              </span>
            </Link>
          ))}
          {items.length === 0 && (
            <div className="card-soft rounded-2xl p-8 text-center">
              <p className="text-sm font-semibold text-aivaluate-charcoal">Your first evaluation is waiting.</p>
              <p className="mt-1 text-xs text-gray-500">Upload a marksheet to see it appear here.</p>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

const TONES = {
  orange: "bg-aivaluate-peach text-aivaluate-orange",
  green: "bg-emerald-50 text-emerald-600",
  indigo: "bg-indigo-50 text-indigo-600",
  cyan: "bg-cyan-50 text-cyan-600",
};

function Stat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof FileCheck2;
  label: string;
  value: string;
  tone: keyof typeof TONES;
}) {
  return (
    <div className="card-soft card-hover rounded-2xl p-4">
      <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${TONES[tone]}`}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <p className="mt-3 text-2xl font-extrabold tracking-[-0.04em]">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}
