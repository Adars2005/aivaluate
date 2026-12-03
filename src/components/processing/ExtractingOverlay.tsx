"use client";

import { Sparkles } from "lucide-react";

export function ExtractingOverlay({ label = "Extracting..." }: { label?: string }) {
  return (
    <div className="flex min-h-[calc(100vh-116px)] items-center justify-center rounded-[32px] bg-white shadow-[0_8px_40px_rgba(15,23,42,0.04)] lg:min-h-[calc(100vh-130px)]">
      <div className="flex flex-col items-center px-6 py-16 text-center">
        <div className="relative mb-6 h-24 w-28 animate-[pulse_1.9s_ease-in-out_infinite]">
          <Sparkles className="absolute left-8 top-0 h-14 w-14 text-aivaluate-orange" fill="currentColor" />
          <Sparkles className="absolute bottom-0 right-0 h-10 w-10 text-orange-400" fill="currentColor" />
          <Sparkles className="absolute bottom-3 left-1 h-6 w-6 text-orange-300" fill="currentColor" />
        </div>
        <h2 className="text-3xl font-bold tracking-tight">{label}</h2>
        <p className="mt-2 text-gray-500">This may take a while.</p>
      </div>
    </div>
  );
}
