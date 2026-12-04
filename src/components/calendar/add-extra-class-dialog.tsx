"use client";

import { useEffect, useState, useTransition } from "react";
import { useForm, Controller, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { createExtraClass, getCompensationCandidates, type CompensationCandidate } from "@/lib/actions/sessions";
import { formatDateInTz, formatTimeInTz, todayISODate } from "@/lib/dates";
import { formatDuration } from "@/lib/format";
import type { StudentLite } from "@/lib/types";
import { cn } from "@/lib/utils";
import { extraClassSchema } from "@/lib/validation";

type FormInput = z.input<typeof extraClassSchema>;
type FormOutput = z.output<typeof extraClassSchema>;

export type ExtraClassPrefill = {
  date?: string;
  start_time?: string;
  duration_minutes?: number;
  student_id?: string;
  subject?: string;
  kind?: "extra" | "compensation";
  compensates_session_id?: string;
};

const DURATIONS = [30, 45, 60, 75, 90, 120, 150, 180];

/** Add an ad-hoc extra class, or a compensation class linked to a cancelled one. */
export function AddExtraClassDialog({
  open,
  onOpenChange,
  students,
  prefill,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: StudentLite[];
  prefill?: ExtraClassPrefill;
  onCreated: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [candidates, setCandidates] = useState<CompensationCandidate[] | null>(null);
  const [loadingCandidates, startLoading] = useTransition();
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(extraClassSchema),
    defaultValues: { kind: "extra", compensates_session_id: "", student_id: "", title: "", subject: "", date: todayISODate(), start_time: "17:00", duration_minutes: 60 },
  });
  const { register, handleSubmit, control, reset, setValue, formState } = form;
  const errors = formState.errors;
  const studentId = useWatch({ control, name: "student_id" });
  const kind = useWatch({ control, name: "kind" }) ?? "extra";
  const selectedStudent = students.find((s) => s.id === studentId);

  useEffect(() => {
    if (open) {
      reset({
        kind: prefill?.kind ?? "extra",
        compensates_session_id: prefill?.compensates_session_id ?? "",
        student_id: prefill?.student_id ?? "",
        title: "",
        subject: prefill?.subject ?? students.find((s) => s.id === prefill?.student_id)?.subjects?.[0] ?? "",
        date: prefill?.date ?? todayISODate(),
        start_time: prefill?.start_time ?? "17:00",
        duration_minutes: prefill?.duration_minutes && DURATIONS.includes(prefill.duration_minutes) ? prefill.duration_minutes : 60,
      });
    }
  }, [open, prefill, reset, students]);

  // Load the student's cancelled classes when making a compensation class.
  useEffect(() => {
    if (!open || kind !== "compensation" || !studentId) return;
    startLoading(async () => {
      const res = await getCompensationCandidates(studentId);
      const list = res.ok ? (res.data ?? []) : [];
      setCandidates(list);
      const current = form.getValues("compensates_session_id");
      if (!current || !list.some((c) => c.id === current)) setValue("compensates_session_id", list[0]?.id ?? "");
    });
  }, [open, kind, studentId, form, setValue]);

  const onSubmit = handleSubmit((values) => {
    startTransition(async () => {
      const res = await createExtraClass(values);
      if (res.ok) {
        toast.success(res.message ?? "Class added");
        onOpenChange(false);
        onCreated();
      } else toast.error(res.error);
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a class</DialogTitle>
          <DialogDescription>A one-off class, or a compensation class to make up for one you cancelled.</DialogDescription>
        </DialogHeader>
        {students.length === 0 ? (
          <DialogBody>
            <EmptyState compact illustration="students" title="No active students" description="Add a student first." />
          </DialogBody>
        ) : (
          <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
            <DialogBody className="grid gap-4 sm:grid-cols-2">
              <div className="grid grid-cols-2 gap-2 sm:col-span-2" role="radiogroup" aria-label="Type of class">
                {(
                  [
                    ["extra", "Extra (ad-hoc)", "Exam prep, doubt clearing…"],
                    ["compensation", "Compensation", "Makes up for a cancelled class"],
                  ] as const
                ).map(([value, title, text]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={kind === value}
                    onClick={() => setValue("kind", value)}
                    className={cn("rounded-lg border px-3 py-2 text-left text-sm transition", kind === value ? "border-primary bg-primary/5" : "hover:bg-slate-50")}
                  >
                    <span className="font-medium text-slate-900">{title}</span>
                    <span className="block text-xs text-muted-foreground">{text}</span>
                  </button>
                ))}
              </div>

              <Field label="Student" error={errors.student_id?.message} className="sm:col-span-2" required>
                <Controller
                  control={control}
                  name="student_id"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => {
                        field.onChange(v);
                        setCandidates(null);
                        const s = students.find((x) => x.id === v);
                        if (s?.subjects?.[0]) setValue("subject", s.subjects[0], { shouldValidate: true });
                      }}
                    >
                      <SelectTrigger aria-invalid={!!errors.student_id}>
                        <SelectValue placeholder="Choose a student" />
                      </SelectTrigger>
                      <SelectContent>
                        {students.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.full_name} · {s.grade}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              {kind === "compensation" && (
                <Field
                  label="Makes up for"
                  className="sm:col-span-2"
                  error={errors.compensates_session_id?.message}
                  hint={studentId ? undefined : "Choose a student first"}
                  required
                >
                  <Controller
                    control={control}
                    name="compensates_session_id"
                    render={({ field }) =>
                      loadingCandidates ? (
                        <p className="flex h-9 items-center gap-2 text-sm text-muted-foreground">
                          <Loader2 className="size-4 animate-spin" /> Loading cancelled classes…
                        </p>
                      ) : candidates && candidates.length === 0 ? (
                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                          No cancelled classes waiting for compensation in the last 90 days. Add it as an extra class instead.
                        </p>
                      ) : (
                        <Select value={field.value || undefined} onValueChange={field.onChange} disabled={!studentId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose the cancelled class" />
                          </SelectTrigger>
                          <SelectContent>
                            {(candidates ?? []).map((c) => (
                              <SelectItem key={c.id} value={c.id}>
                                {formatDateInTz(c.start_datetime, "EEE d MMM")} · {formatTimeInTz(c.start_datetime)} · {c.subject ?? "Class"}
                                {c.cancel_reason ? ` (${c.cancel_reason.slice(0, 30)})` : ""}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )
                    }
                  />
                </Field>
              )}

              <Field label="Subject" htmlFor="xc-subject" error={errors.subject?.message} required>
                <Input id="xc-subject" list="xc-subjects" {...register("subject")} aria-invalid={!!errors.subject} />
                <datalist id="xc-subjects">
                  {selectedStudent?.subjects?.map((s) => <option key={s} value={s} />)}
                </datalist>
              </Field>
              <Field label="Title (optional)" htmlFor="xc-title" hint="Defaults to subject + name">
                <Input id="xc-title" placeholder={kind === "compensation" ? "Make-up class" : "Pre-board revision"} {...register("title")} />
              </Field>
              <Field label="Date" htmlFor="xc-date" error={errors.date?.message} required>
                <Input id="xc-date" type="date" {...register("date")} aria-invalid={!!errors.date} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Start" htmlFor="xc-time" error={errors.start_time?.message} required>
                  <Input id="xc-time" type="time" step={300} {...register("start_time")} />
                </Field>
                <Field label="Duration" error={errors.duration_minutes?.message}>
                  <Controller
                    control={control}
                    name="duration_minutes"
                    render={({ field }) => (
                      <Select value={String(field.value)} onValueChange={(v) => field.onChange(Number(v))}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {DURATIONS.map((d) => (
                            <SelectItem key={d} value={String(d)}>
                              {formatDuration(d)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
              </div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending || (kind === "compensation" && candidates !== null && candidates.length === 0)}>
                {pending && <Loader2 className="animate-spin" />}
                {kind === "compensation" ? "Add compensation class" : "Add class"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
