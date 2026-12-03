"use client";

import { FileCheck2, ScanLine, Sparkles, Zap } from "lucide-react";

export function Hero() {
  return (
    <div className="relative mx-auto my-5 max-w-3xl lg:my-7">
      <div className="pointer-events-none absolute inset-x-16 top-1/2 h-20 -translate-y-1/2 rounded-full bg-orange-300/25 blur-3xl" />
      <div className="relative flex flex-col items-center justify-between gap-3 rounded-[22px] border border-white/80 bg-white/70 px-4 py-3 shadow-[0_18px_50px_-24px_rgba(16,24,40,0.3)] backdrop-blur-xl sm:flex-row sm:px-5">
        <div className="flex items-center gap-3">
          <span className="brand-gradient flex h-9 w-9 items-center justify-center rounded-xl">
            <Sparkles className="h-4 w-4 text-white" />
          </span>
          <div>
            <p className="text-sm font-bold tracking-[-0.02em] text-aivaluate-charcoal">
              One AI pass. Evidence for every mark.
            </p>
            <p className="text-xs text-gray-500">Scan with your camera or upload a PDF from any device.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1.5 text-[11px] font-semibold text-aivaluate-orange">
            <Zap className="h-3 w-3" /> 0 tokens to reopen
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-[11px] font-semibold text-indigo-600">
            <ScanLine className="h-3 w-3" /> Any page count
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700">
            <FileCheck2 className="h-3 w-3" /> Teacher approved
          </span>
        </div>
      </div>
    </div>
  );
}
