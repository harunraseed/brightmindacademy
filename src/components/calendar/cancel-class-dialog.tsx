"use client";

import { useState, useTransition } from "react";
import { CalendarX2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cancelSession } from "@/lib/actions/sessions";
import { formatDateInTz, formatTimeInTz } from "@/lib/dates";
import type { Cancellation, ClassSession } from "@/lib/types";
import { cn } from "@/lib/utils";

const OPTIONS: { value: Cancellation; title: string; text: string }[] = [
  {
    value: "excluded",
    title: "Teacher cancelled · don't count it",
    text: "Left out of attendance and reports. Add a compensation class to make up for it.",
  },
  {
    value: "absent",
    title: "Student missed it · count as absent",
    text: "Shows as an absent class in attendance and reports.",
  },
];

/**
 * Asks how a cancelled class should be treated in reports, with an optional reason,
 * and offers to add a compensation class straight away.
 */
export function CancelClassDialog({
  session,
  studentName,
  open,
  onOpenChange,
  onCancelled,
  onAddCompensation,
}: {
  session: Pick<ClassSession, "id" | "start_datetime" | "end_datetime" | "subject" | "cancellation" | "cancel_reason">;
  studentName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCancelled: (patch: { status: "cancelled"; cancellation: Cancellation; cancel_reason: string | null; attendance: "absent" | null }) => void;
  onAddCompensation?: () => void;
}) {
  const [choice, setChoice] = useState<Cancellation>(session.cancellation ?? "excluded");
  const [reason, setReason] = useState(session.cancel_reason ?? "");
  const [compensate, setCompensate] = useState(Boolean(onAddCompensation));
  const [pending, start] = useTransition();

  function confirm() {
    start(async () => {
      const res = await cancelSession({ session_id: session.id, cancellation: choice, reason });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? "Class cancelled");
      onCancelled({ status: "cancelled", cancellation: choice, cancel_reason: reason.trim() || null, attendance: choice === "absent" ? "absent" : null });
      onOpenChange(false);
      if (choice === "excluded" && compensate) onAddCompensation?.();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarX2 className="size-5 text-rose-600" /> Cancel this class?
          </DialogTitle>
          <DialogDescription>
            {studentName} · {session.subject ?? "Class"} · {formatDateInTz(session.start_datetime, "EEE d MMM")}, {formatTimeInTz(session.start_datetime)}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div className="space-y-2" role="radiogroup" aria-label="How should this class count?">
            <p className="text-sm font-medium text-slate-700">How should it count in attendance and reports?</p>
            {OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={choice === o.value}
                onClick={() => setChoice(o.value)}
                className={cn(
                  "w-full rounded-xl border p-3 text-left transition",
                  choice === o.value ? (o.value === "absent" ? "border-rose-400 bg-rose-50" : "border-primary bg-primary/5") : "hover:bg-slate-50",
                )}
              >
                <span className="flex items-center gap-2 text-sm font-medium text-slate-900">
                  <span className={cn("grid size-4 place-items-center rounded-full border-2", choice === o.value ? "border-primary" : "border-slate-300")}>
                    {choice === o.value && <span className="size-2 rounded-full bg-primary" />}
                  </span>
                  {o.title}
                </span>
                <span className="mt-1 block pl-6 text-xs text-muted-foreground">{o.text}</span>
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cancel-reason">Reason (optional)</Label>
            <Textarea id="cancel-reason" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Teacher unwell / Student had a school exam" />
          </div>
          {onAddCompensation && choice === "excluded" && (
            <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={compensate} onChange={(e) => setCompensate(e.target.checked)} />
              <span>
                <span className="font-medium text-slate-900">Schedule a compensation class now</span>
                <span className="block text-muted-foreground">Opens the add-class form, linked to this class.</span>
              </span>
            </label>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Keep the class
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Cancel class
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
