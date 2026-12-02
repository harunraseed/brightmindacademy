"use client";

import { useEffect, useTransition } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { createExtraClass } from "@/lib/actions/sessions";
import { todayISODate } from "@/lib/dates";
import { formatDuration } from "@/lib/format";
import type { StudentLite } from "@/lib/types";
import { extraClassSchema } from "@/lib/validation";
import { z } from "zod";

type FormInput = z.input<typeof extraClassSchema>;
type FormOutput = z.output<typeof extraClassSchema>;

export type ExtraClassPrefill = { date?: string; start_time?: string; duration_minutes?: number };

const DURATIONS = [30, 45, 60, 75, 90, 120, 150, 180];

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
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(extraClassSchema),
    defaultValues: {
      student_id: "",
      title: "",
      subject: "",
      date: todayISODate(),
      start_time: "17:00",
      duration_minutes: 60,
    },
  });
  const { register, handleSubmit, control, reset, setValue, watch, formState } = form;
  const errors = formState.errors;
  const studentId = watch("student_id");
  const selectedStudent = students.find((s) => s.id === studentId);

  useEffect(() => {
    if (open) {
      reset({
        student_id: "",
        title: "",
        subject: "",
        date: prefill?.date ?? todayISODate(),
        start_time: prefill?.start_time ?? "17:00",
        duration_minutes: prefill?.duration_minutes && DURATIONS.includes(prefill.duration_minutes) ? prefill.duration_minutes : 60,
      });
    }
  }, [open, prefill, reset]);

  const onSubmit = handleSubmit((values) => {
    startTransition(async () => {
      const res = await createExtraClass(values);
      if (res.ok) {
        toast.success("Extra class added");
        onOpenChange(false);
        onCreated();
      } else toast.error(res.error);
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add extra class</DialogTitle>
          <DialogDescription>A one-off session, e.g. exam prep or a doubt-clearing class.</DialogDescription>
        </DialogHeader>
        {students.length === 0 ? (
          <DialogBody>
            <EmptyState compact illustration="students" title="No active students" description="Add a student first." />
          </DialogBody>
        ) : (
          <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
            <DialogBody className="grid gap-4 sm:grid-cols-2">
              <Field label="Student" error={errors.student_id?.message} className="sm:col-span-2" required>
                <Controller
                  control={control}
                  name="student_id"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => {
                        field.onChange(v);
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
              <Field label="Subject" htmlFor="xc-subject" error={errors.subject?.message} required>
                <Input id="xc-subject" list="xc-subjects" {...register("subject")} aria-invalid={!!errors.subject} />
                <datalist id="xc-subjects">
                  {selectedStudent?.subjects?.map((s) => <option key={s} value={s} />)}
                </datalist>
              </Field>
              <Field label="Title (optional)" htmlFor="xc-title" hint="Defaults to subject + name">
                <Input id="xc-title" placeholder="Pre-board revision" {...register("title")} />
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
              <Button type="submit" disabled={pending}>
                {pending && <Loader2 className="animate-spin" />}
                Add class
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
