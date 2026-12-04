"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Camera, CheckCircle2, ImagePlus, Loader2, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitHomework } from "@/lib/actions/homework";
import { compressImage, randomId, removeUploaded, uploadFile } from "@/lib/client/upload";
import { SUBMISSION_MAX_BYTES, SUBMISSION_MAX_FILES } from "@/lib/constants";
import { formatBytes } from "@/lib/format";

type Item = { id: string; file: File; preview: string };

/**
 * Take photos (or pick from the gallery), check them, then submit.
 * Photos are shrunk on the phone, uploaded straight to private storage, then handed in.
 */
export function PhotoUploader({ homeworkId, studentId, resubmit }: { homeworkId: string; studentId: string; resubmit?: boolean }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [note, setNote] = useState("");
  const [progress, setProgress] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  // Free the preview images when leaving the page.
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.preview)), []);

  function add(files: FileList | null) {
    if (!files) return;
    const incoming = Array.from(files).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (incoming.length < files.length) toast.error("Only photos can be added here.");
    const room = SUBMISSION_MAX_FILES - items.length;
    if (incoming.length > room) toast.error(`You can add up to ${SUBMISSION_MAX_FILES} photos.`);
    setItems((cur) => [...cur, ...incoming.slice(0, room).map((file) => ({ id: randomId(), file, preview: URL.createObjectURL(file) }))]);
  }

  function remove(id: string) {
    setItems((cur) => {
      const it = cur.find((i) => i.id === id);
      if (it) URL.revokeObjectURL(it.preview);
      return cur.filter((i) => i.id !== id);
    });
  }

  function submit() {
    if (!items.length) return void toast.error("Add at least one photo of your work.");
    start(async () => {
      const uploaded: string[] = [];
      try {
        for (const [n, it] of items.entries()) {
          setProgress(`Uploading photo ${n + 1} of ${items.length}…`);
          const blob = await compressImage(it.file);
          if (blob.size > SUBMISSION_MAX_BYTES) throw new Error(`Photo ${n + 1} is too large (${formatBytes(blob.size)}). Try a smaller photo.`);
          const type = blob.type === "image/png" || blob.type === "image/webp" ? blob.type : "image/jpeg";
          const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
          const path = `${studentId}/${homeworkId}/${String(n + 1).padStart(2, "0")}-${randomId()}.${ext}`;
          await uploadFile("submissions", path, blob, type);
          uploaded.push(path);
        }
        setProgress("Handing in…");
        const res = await submitHomework({ homework_id: homeworkId, files: uploaded, note });
        if (!res.ok) throw new Error(res.error);
        setDone(true);
        toast.success(res.message ?? "Submitted");
        items.forEach((i) => URL.revokeObjectURL(i.preview));
        setItems([]);
        router.refresh();
      } catch (e) {
        await removeUploaded("submissions", uploaded);
        toast.error((e as Error).message || "Could not submit. Please try again.");
      } finally {
        setProgress(null);
      }
    });
  }

  if (done) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
        <CheckCircle2 className="size-5 shrink-0" />
        Handed in! Your teacher will review it and you will see the result here.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {resubmit && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Upload all the pages again. Your new photos replace the ones you sent before.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <input ref={galleryRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <Button type="button" size="lg" variant="brand" onClick={() => cameraRef.current?.click()} disabled={pending || items.length >= SUBMISSION_MAX_FILES}>
          <Camera /> Take photo
        </Button>
        <Button type="button" size="lg" variant="outline" onClick={() => galleryRef.current?.click()} disabled={pending || items.length >= SUBMISSION_MAX_FILES}>
          <ImagePlus /> From gallery
        </Button>
      </div>

      {items.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
          {items.map((it, i) => (
            <li key={it.id} className="relative aspect-[3/4] overflow-hidden rounded-lg border bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
              <img src={it.preview} alt={`Page ${i + 1}`} className="size-full object-cover" />
              <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 text-[11px] text-white">{i + 1}</span>
              {!pending && (
                <button
                  type="button"
                  onClick={() => remove(it.id)}
                  className="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
                  aria-label={`Remove page ${i + 1}`}
                >
                  <X className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          Take a clear photo of each page, in good light, with the whole page in the frame. Up to {SUBMISSION_MAX_FILES} photos.
        </p>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="sub-note">Note for your teacher (optional)</Label>
        <Textarea id="sub-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="e.g. I was not sure about question 4." />
      </div>

      <Button type="button" size="lg" className="w-full sm:w-auto" onClick={submit} disabled={pending || items.length === 0}>
        {pending ? <Loader2 className="animate-spin" /> : <Send />}
        {pending ? progress ?? "Submitting…" : `Hand in ${items.length ? `${items.length} photo${items.length === 1 ? "" : "s"}` : ""}`}
      </Button>
    </div>
  );
}
