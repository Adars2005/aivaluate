"use client";

import { FileText, Upload, X } from "lucide-react";
import { useState, type DragEvent } from "react";
import { formatBytes } from "@/lib/pdf/rasterize";
import type { PreparedFile } from "@/lib/types";

export function FileCard({
  file,
  onRemove,
}: {
  file: PreparedFile;
  onRemove: () => void;
}) {
  return (
    <div className="dashed-drop relative flex min-h-[128px] items-center justify-center rounded-3xl bg-white/60 px-5 py-6 sm:min-h-[168px] sm:py-8">
      <button
        type="button"
        onClick={onRemove}
        className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-aivaluate-charcoal text-white"
        aria-label="Remove file"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <div className="flex max-w-full items-center gap-3 rounded-2xl bg-white px-3 py-3 shadow-[0_8px_30px_rgba(15,23,42,0.08)] sm:px-4 sm:py-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-500 sm:h-12 sm:w-12">
          <FileText className="h-6 w-6 sm:h-7 sm:w-7" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-aivaluate-ink">{file.name}</p>
          <p className="text-xs text-gray-500">
            {formatBytes(file.size)} • {file.pageCount} {file.pageCount === 1 ? "Page" : "Pages"}
          </p>
        </div>
      </div>
    </div>
  );
}

export function EmptyDropzone({
  labelAccent,
  labelRest,
  onPick,
  onDropFile,
}: {
  labelAccent: string;
  labelRest: string;
  onPick: () => void;
  onDropFile?: (file?: File) => void;
}) {
  const [dragging, setDragging] = useState(false);

  function drop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    onDropFile?.(event.dataTransfer.files?.[0]);
  }

  return (
    <button
      type="button"
      onClick={onPick}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
      className={`dashed-drop group flex min-h-[128px] w-full flex-col items-center justify-center rounded-3xl bg-white px-6 py-6 text-center transition sm:min-h-[168px] sm:py-8 ${
        dragging ? "scale-[1.01] bg-orange-50 ring-2 ring-aivaluate-orange" : "hover:bg-orange-50/40"
      }`}
    >
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-aivaluate-peach transition group-hover:scale-105 sm:h-12 sm:w-12">
        <Upload className="h-5 w-5 text-aivaluate-orange sm:h-6 sm:w-6" />
      </span>
      <p className="text-[15px] font-semibold sm:text-base">
        {labelRest} <span className="text-aivaluate-orange">{labelAccent}</span>
      </p>
      <p className="mt-2 text-xs text-gray-400">PDF up to 100MB · any page count</p>
    </button>
  );
}
