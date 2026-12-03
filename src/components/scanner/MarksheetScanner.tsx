"use client";

import { dataUrlToBase64 } from "@/lib/pdf/image";
import { PDFDocument } from "pdf-lib";
import { Camera, Check, ChevronDown, ChevronUp, RotateCcw, Trash2, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Props = {
  onComplete: (file: File, pages: string[]) => void;
  onCancel: () => void;
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read photo"));
    img.src = src;
  });
}

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read photo"));
    reader.readAsDataURL(blob);
  });
}

export function MarksheetScanner({ onComplete, onCancel }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const hasCamera = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

  useEffect(() => {
    return () => streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  async function startCamera() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 3840 },
          height: { ideal: 2160 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      setError(
        name === "NotAllowedError"
          ? "Camera permission was denied. Use “Choose photos” instead, or allow camera access in your browser."
          : name === "NotFoundError"
            ? "No camera was found. Use “Choose photos” instead."
            : "The camera could not start. Use “Choose photos” instead.",
      );
    }
  }

  async function capture() {
    const video = videoRef.current;
    if (!video) return;
    setError(null);
    try {
      const ImageCaptureCtor = (window as unknown as { ImageCapture?: new (track: MediaStreamTrack) => { takePhoto: () => Promise<Blob> } }).ImageCapture;
      let dataUrl: string;
      if (ImageCaptureCtor && streamRef.current?.getVideoTracks()[0]) {
        const capture = new ImageCaptureCtor(streamRef.current.getVideoTracks()[0]);
        dataUrl = await blobToDataUrl(await capture.takePhoto());
      } else {
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext("2d")?.drawImage(video, 0, 0);
        dataUrl = canvas.toDataURL("image/jpeg", 0.9);
      }
      setPages((prev) => [...prev, dataUrl]);
    } catch {
      setError("Could not capture this frame. Try again or choose photos from your device.");
    }
  }

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    try {
      const added = await Promise.all(Array.from(files).map(blobToDataUrl));
      setPages((prev) => [...prev, ...added]);
    } catch {
      setError("Could not read one of the selected photos.");
    }
  }

  function move(index: number, delta: number) {
    setPages((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function rotate(index: number) {
    const img = await loadImage(pages[index]);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalHeight;
    canvas.height = img.naturalWidth;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    setPages((prev) => prev.map((p, i) => (i === index ? canvas.toDataURL("image/jpeg", 0.9) : p)));
  }

  async function finish() {
    if (!pages.length) return;
    setBusy(true);
    setError(null);
    try {
      const pdf = await PDFDocument.create();
      for (const pageData of pages) {
        const img = await loadImage(pageData);
        const embedded = await pdf.embedJpg(dataUrlToBase64(pageData).data);
        const pdfPage = pdf.addPage([img.naturalWidth, img.naturalHeight]);
        pdfPage.drawImage(embedded, { x: 0, y: 0, width: img.naturalWidth, height: img.naturalHeight });
      }
      const bytes = await pdf.save();
      const file = new File([bytes as BlobPart], `marksheet-${new Date().toISOString().slice(0, 10)}.pdf`, {
        type: "application/pdf",
      });
      streamRef.current?.getTracks().forEach((t) => t.stop());
      onComplete(file, pages);
    } catch {
      setError("Could not build the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-[28px] bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Scan marksheet</h2>
        <button onClick={onCancel} className="rounded-full p-2 text-gray-400 hover:bg-gray-100" aria-label="Close scanner">
          <X className="h-5 w-5" />
        </button>
      </div>
      <p className="mt-1 text-sm text-gray-500">
        Capture one photo per page. Pages are saved as a single PDF in your browser.
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl bg-gray-900">
          <video ref={videoRef} playsInline muted className="aspect-[4/3] w-full object-cover" />
          <div className="flex flex-wrap gap-2 p-3">
            {!cameraOn ? (
              <button onClick={startCamera} disabled={!hasCamera} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50">
                <Camera className="h-4 w-4" /> Start camera
              </button>
            ) : (
              <button onClick={capture} className="inline-flex items-center gap-2 rounded-full bg-aivaluate-orange px-4 py-2 text-sm font-semibold text-white">
                <Camera className="h-4 w-4" /> Capture page
              </button>
            )}
            <button onClick={() => photoInputRef.current?.click()} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white">
              <Upload className="h-4 w-4" /> Choose photos
            </button>
            <input ref={photoInputRef} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold">Pages ({pages.length})</p>
          {pages.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-2xl border-2 border-dashed border-gray-200 text-sm text-gray-400">
              No pages captured yet
            </div>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {pages.map((page, i) => (
                <div key={`${i}-${page.slice(-12)}`} className="flex items-center gap-2 rounded-xl bg-gray-50 p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={page} alt={`Page ${i + 1}`} className="h-12 w-12 rounded-lg object-cover" />
                  <span className="flex-1 text-sm font-medium">Page {i + 1}</span>
                  <button onClick={() => move(i, -1)} aria-label="Move up" className="p-1 text-gray-500"><ChevronUp className="h-4 w-4" /></button>
                  <button onClick={() => move(i, 1)} aria-label="Move down" className="p-1 text-gray-500"><ChevronDown className="h-4 w-4" /></button>
                  <button onClick={() => rotate(i)} aria-label="Rotate" className="p-1 text-gray-500"><RotateCcw className="h-4 w-4" /></button>
                  <button onClick={() => setPages((prev) => prev.filter((_, n) => n !== i))} aria-label="Delete" className="p-1 text-red-500"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          )}
          <button
            disabled={!pages.length || busy}
            onClick={finish}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-aivaluate-charcoal py-3 text-sm font-semibold text-white disabled:bg-gray-300"
          >
            <Check className="h-4 w-4" /> {busy ? "Building PDF..." : "Save PDF & evaluate"}
          </button>
        </div>
      </div>
      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}
    </div>
  );
}
