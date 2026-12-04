"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, ImageOff, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SignedFile } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Big preview with thumbnails, arrow keys, rotate, and "open full size". */
export function PhotoViewer({ files, className }: { files: SignedFile[]; className?: string }) {
  const [i, setI] = useState(0);
  const [rot, setRot] = useState(0);
  const current = files[i];

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight") setI((x) => Math.min(files.length - 1, x + 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [files.length]);

  if (!files.length) return null;
  return (
    <div className={cn("space-y-2", className)}>
      <div className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-xl bg-slate-900">
        {current?.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- private, short-lived signed URL
          <img
            src={current.url}
            alt={`Page ${i + 1} of ${files.length}`}
            className="max-h-full max-w-full object-contain transition-transform"
            style={{ transform: `rotate(${rot}deg)` }}
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-sm text-slate-300">
            <ImageOff className="size-8" /> Preview not available
          </div>
        )}
        {files.length > 1 && (
          <>
            <Button size="icon" variant="secondary" className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full opacity-90" onClick={() => { setI((x) => Math.max(0, x - 1)); setRot(0); }} disabled={i === 0} aria-label="Previous photo">
              <ChevronLeft />
            </Button>
            <Button size="icon" variant="secondary" className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full opacity-90" onClick={() => { setI((x) => Math.min(files.length - 1, x + 1)); setRot(0); }} disabled={i === files.length - 1} aria-label="Next photo">
              <ChevronRight />
            </Button>
          </>
        )}
        <div className="absolute right-2 bottom-2 flex gap-1.5">
          <Button size="icon-sm" variant="secondary" onClick={() => setRot((r) => (r + 90) % 360)} aria-label="Rotate">
            <RotateCw />
          </Button>
          {current?.url && (
            <Button size="icon-sm" variant="secondary" asChild>
              <a href={current.url} target="_blank" rel="noopener noreferrer" aria-label="Open full size">
                <ExternalLink />
              </a>
            </Button>
          )}
        </div>
        <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">
          {i + 1} / {files.length}
        </span>
      </div>
      {files.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {files.map((f, idx) => (
            <button
              key={f.path}
              type="button"
              onClick={() => { setI(idx); setRot(0); }}
              className={cn("size-16 shrink-0 overflow-hidden rounded-lg border-2 bg-slate-100", idx === i ? "border-blue-700" : "border-transparent")}
              aria-label={`Photo ${idx + 1}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {f.url && <img src={f.url} alt="" className="size-full object-cover" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
