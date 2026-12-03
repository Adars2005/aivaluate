"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import type { Question, UnmatchedAnswer } from "@/lib/types";

function scoreTone(awarded: number, max: number) {
  if (awarded <= 0) return "bg-red-100 text-red-600";
  if (awarded >= max) return "bg-emerald-100 text-emerald-700";
  return "bg-orange-100 text-orange-600";
}

export function QuestionCard({
  question,
  selected,
  expanded,
  edited,
  onSelect,
  onEditMarks,
}: {
  question: Question;
  selected: boolean;
  expanded: boolean;
  edited?: boolean;
  onSelect: () => void;
  onEditMarks?: (value: number) => void;
}) {
  const sub = question.subpart;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-2xl bg-white p-4 text-left shadow-sm transition ${
        selected ? "ring-2 ring-aivaluate-orange" : "ring-1 ring-transparent"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-aivaluate-charcoal text-sm font-semibold text-white">
          {question.parentNumber}
          {sub && (
            <span className="absolute -bottom-1 -right-1 rounded bg-white px-1 text-[10px] font-bold text-aivaluate-ink">
              {sub}.
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center justify-end gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${scoreTone(
                question.awardedMarks,
                question.maxMarks,
              )}`}
            >
              {question.awardedMarks}/{question.maxMarks}
            </span>
            {expanded ? (
              <ChevronUp className="h-4 w-4 text-gray-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-gray-400" />
            )}
          </div>
          <p className="text-sm leading-relaxed text-gray-800">{question.text}</p>
          {expanded && (
            <div className="mt-3 rounded-xl bg-gray-50 p-3">
              <p className="text-xs font-semibold text-gray-700">AI Feedback</p>
              <p className="mt-1 text-sm text-gray-600">
                {question.feedback}
                {edited && <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-600">edited</span>}
              </p>
              {onEditMarks && (
                <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-gray-600" onClick={(e) => e.stopPropagation()}>
                  Teacher marks
                  <select
                    value={question.awardedMarks}
                    onChange={(e) => onEditMarks(Number(e.target.value))}
                    className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-sm"
                  >
                    {Array.from({ length: Math.floor(question.maxMarks) + 1 }, (_, i) => (
                      <option key={i} value={i}>{i}</option>
                    ))}
                  </select>
                </label>
              )}
              {question.status === "unanswered" && (
                <p className="mt-2 text-xs font-medium text-red-500">Unanswered — no region on the sheet.</p>
              )}
              {question.transcribedAnswer && (
                <p className="mt-2 text-xs text-gray-500">
                  Transcribed: {question.transcribedAnswer}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

export function UnmatchedCard({
  item,
  selected,
  onSelect,
}: {
  item: UnmatchedAnswer;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-2xl bg-white p-4 text-left ${
        selected ? "ring-2 ring-aivaluate-orange" : "ring-1 ring-gray-100"
      }`}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Unmapped writing</p>
      <p className="mt-1 text-sm text-gray-700">{item.transcribedText}</p>
    </button>
  );
}
