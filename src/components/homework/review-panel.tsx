"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, History, Loader2, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { HomeworkStateBadge } from "@/components/shared/badges";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewSubmission } from "@/lib/actions/homework";
import { APP_TIMEZONE, HOMEWORK_STATE_STYLES } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import { formatMarks } from "@/lib/format";
import type { HomeworkStudentRow } from "@/lib/data/academics";
import type { Homework } from "@/lib/types";
import { PhotoViewer } from "./photo-viewer";

export function ReviewDialog({
  row,
  homework,
  onClose,
  onNext,
}: {
  row: HomeworkStudentRow | null;
  homework: Homework;
  onClose: () => void;
  onNext?: () => void;
}) {
  const sub = row?.submission ?? null;
  const [comment, setComment] = useState(sub?.teacher_comment ?? "");
  const [score, setScore] = useState(sub?.score != null ? String(sub.score) : "");
  const [pending, start] = useTransition();

  function decide(status: "approved" | "needs_revision" | "rejected") {
    if (!sub) return;
    start(async () => {
      const res = await reviewSubmission({ submission_id: sub.id, status, comment, score: score === "" ? "" : Number(score) });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${row!.student.full_name}: ${res.message}`);
      if (onNext) onNext();
      else onClose();
    });
  }

  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {row?.student.full_name}
            {sub && <HomeworkStateBadge state={sub.status} late={new Date(sub.submitted_at) > new Date(homework.due_at)} />}
          </DialogTitle>
          <DialogDescription>
            {homework.title}
            {sub && ` · attempt ${sub.attempt} · handed in ${formatDateInTz(sub.submitted_at, "d MMM, h:mm a", APP_TIMEZONE)}`}
          </DialogDescription>
        </DialogHeader>
        {sub && (
          <DialogBody className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
            <PhotoViewer files={sub.files} />
            <div className="space-y-4">
              {sub.note && (
                <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                  <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Student&apos;s note</p>
                  <p className="whitespace-pre-line text-slate-800">{sub.note}</p>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="rv-comment">Comment for the student</Label>
                <Textarea id="rv-comment" rows={4} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} placeholder="Well done! / Redo Q3: show the steps." />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rv-score">Score {homework.max_score ? `(out of ${formatMarks(homework.max_score)})` : "(optional)"}</Label>
                <Input id="rv-score" type="number" inputMode="decimal" min={0} max={homework.max_score ?? 1000} step="0.5" value={score} onChange={(e) => setScore(e.target.value)} className="w-32" />
              </div>
              <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                <Button variant="meet" onClick={() => decide("approved")} disabled={pending}>
                  {pending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Approve
                </Button>
                <Button className="bg-amber-500 text-white hover:bg-amber-600" onClick={() => decide("needs_revision")} disabled={pending}>
                  <RotateCcw /> Redo
                </Button>
                <Button variant="destructive" onClick={() => decide("rejected")} disabled={pending}>
                  <XCircle /> Not approved
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Redo and Not approved need a comment. The student can upload again unless it is approved.</p>
              {sub.history.length > 0 && (
                <div className="space-y-2 border-t pt-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    <History className="size-3.5" /> Earlier attempts
                  </p>
                  {[...sub.history].reverse().map((h) => (
                    <div key={h.attempt} className="rounded-lg border px-3 py-2 text-xs">
                      <p className="font-medium text-slate-800">
                        Attempt {h.attempt} · {HOMEWORK_STATE_STYLES[h.status]?.label ?? h.status}
                        {h.score != null ? ` · ${formatMarks(h.score)}` : ""}
                      </p>
                      {h.teacher_comment && <p className="text-muted-foreground">“{h.teacher_comment}”</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </DialogBody>
        )}
      </DialogContent>
    </Dialog>
  );
}
