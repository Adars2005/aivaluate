"use client";

import type { AnswerRegion, Question, UnmatchedAnswer } from "@/lib/types";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";

type Selection =
  | { kind: "question"; item: Question }
  | { kind: "unmatched"; item: UnmatchedAnswer }
  | null;

export function AnswerViewer({
  pages,
  selection,
  zoom,
  setZoom,
  page,
  setPage,
  onImageError,
}: {
  pages: string[];
  selection: Selection;
  zoom: number;
  setZoom: (n: number) => void;
  page: number;
  setPage: (n: number) => void;
  onImageError?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const regions: AnswerRegion[] = useMemo(
    () => (selection ? selection.item.regions : []),
    [selection],
  );
  const label =
    selection?.kind === "question"
      ? `Q${selection.item.displayNumber}`
      : selection?.kind === "unmatched"
        ? "Unmapped"
        : "";

  const pageRegions = useMemo(
    () => regions.filter((r) => r.pageIndex === page),
    [regions, page],
  );

  useEffect(() => {
    if (!regions.length) return;
    setPage(regions[0].pageIndex);
  }, [selection, regions, setPage]);

  useEffect(() => {
    const first = pageRegions[0];
    if (!first || !containerRef.current) return;
    const el = containerRef.current;
    const top = first.y * el.scrollHeight;
    el.scrollTo({ top: Math.max(0, top - 40), behavior: "smooth" });
  }, [page, pageRegions]);

  const pct = Math.round(zoom * 100);

  return (
    <div className="flex h-full min-h-[60vh] flex-col overflow-hidden rounded-[28px] bg-white">
      <div className="flex items-center justify-between bg-aivaluate-charcoal px-4 py-3 text-sm text-white">
        <div className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-white">
          <button onClick={() => setZoom(Math.max(0.5, zoom - 0.1))} aria-label="Zoom out">
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-10 text-center text-xs">{pct}%</span>
          <button onClick={() => setZoom(Math.min(2, zoom + 0.1))} aria-label="Zoom in">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-white">
          <button onClick={() => setPage(Math.max(0, page - 1))} aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-xs">
            Page {page + 1} of {Math.max(pages.length, 1)}
          </span>
          <button
            onClick={() => setPage(Math.min(pages.length - 1, page + 1))}
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div ref={containerRef} className="flex-1 overflow-auto bg-gray-50 px-4 pb-6">
        {pages[page] ? (
          <div
            className="relative mx-auto origin-top"
            style={{ width: `${pct}%` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pages[page]}
              alt={`Answer sheet page ${page + 1}`}
              className="w-full rounded-md shadow-sm"
              onError={onImageError}
            />
            {pageRegions.map((region, i) => (
              <div
                key={`${region.x}-${region.y}-${i}`}
                className="pointer-events-none absolute rounded-md border-[3px] border-green-500 bg-green-400/10"
                style={{
                  left: `${region.x * 100}%`,
                  top: `${region.y * 100}%`,
                  width: `${region.width * 100}%`,
                  height: `${region.height * 100}%`,
                }}
              >
                <span className="absolute -left-0.5 -top-3 rounded bg-green-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {label}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-20 text-center text-sm text-gray-400">No page preview</p>
        )}
      </div>
    </div>
  );
}
