"use client";

import { useEffect, useMemo, useTransition } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlus, ExternalLink, IndianRupee, Loader2, Mail, Trash2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { saveStudent } from "@/lib/actions/students";
import {
  APP_TIMEZONE,
  BOARDS,
  DAYS,
  DEFAULT_GRADE,
  GRADES,
  gradeStyle,
  STUDENT_STATUSES,
  STUDENT_STATUS_STYLES,
  TIMEZONE_OPTIONS,
  tzShortLabel,
} from "@/lib/constants";
import { slotInStudentTz, studentTimeToSlot } from "@/lib/dates";
import { formatClockTime, formatDuration } from "@/lib/format";
import type { StudentWithRelations } from "@/lib/types";
import { cn } from "@/lib/utils";
import { studentFormSchema, type StudentFormInput, type StudentFormValues } from "@/lib/validation";
import { SubjectsInput } from "./subjects-input";

const DURATIONS = [30, 45, 60, 75, 90, 105, 120, 150, 180];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function emptyValues(): StudentFormInput {
  return {
    id: "",
    full_name: "",
    grade: DEFAULT_GRADE,
    board: "CBSE",
    subjects: [],
    city_location: "",
    timezone: "Asia/Kolkata",
    student_phone: "",
    parent_phone: "",
    student_email: "",
    parent_email: "",
    invite_parent: false,
    invite_student: false,
    gmeet_link: "",
    fee_type: "monthly",
    fee_amount: "",
    status: "active",
    notes: "",
    schedules: [{ id: "", day_of_week: 1, start_time: "17:00", duration_minutes: 60, subject: "" }],
  };
}

function toFormValues(s: StudentWithRelations): StudentFormInput {
  return {
    id: s.id,
    full_name: s.full_name,
    grade: s.grade,
    board: s.board,
    subjects: s.subjects ?? [],
    city_location: s.city_location ?? "",
    timezone: s.timezone || "Asia/Kolkata",
    student_phone: s.student_phone ?? "",
    parent_phone: s.parent_phone ?? "",
    student_email: s.student_email ?? "",
    parent_email: s.parent_email ?? "",
    invite_parent: s.invite_parent ?? false,
    invite_student: s.invite_student ?? false,
    gmeet_link: s.gmeet_link ?? "",
    fee_type: s.fee_type,
    fee_amount: s.fee_amount,
    status: s.status,
    notes: s.notes ?? "",
    schedules: s.schedules.map((sc) => ({
      id: sc.id,
      day_of_week: sc.day_of_week,
      start_time: sc.start_time.slice(0, 5),
      duration_minutes: sc.duration_minutes,
      subject: sc.subject,
    })),
  };
}

export function StudentFormDialog({
  open,
  onOpenChange,
  student,
  emailEnabled,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: StudentWithRelations | null;
  emailEnabled: boolean;
}) {
  const isEdit = !!student;
  const [pending, startTransition] = useTransition();
  const form = useForm<StudentFormInput, unknown, StudentFormValues>({
    resolver: zodResolver(studentFormSchema),
    defaultValues: emptyValues(),
  });
  const { register, control, handleSubmit, reset, setValue, formState } = form;
  const errors = formState.errors;
  const { fields, append, remove } = useFieldArray({ control, name: "schedules" });

  useEffect(() => {
    if (open) reset(student ? toFormValues(student) : emptyValues());
  }, [open, student, reset]);

  const watchedSubjects = useWatch({ control, name: "subjects" });
  const subjects = useMemo(() => watchedSubjects ?? [], [watchedSubjects]);
  const feeType = useWatch({ control, name: "fee_type" });
  const grade = useWatch({ control, name: "grade" });
  const tz = useWatch({ control, name: "timezone" });
  const slots = useWatch({ control, name: "schedules" });
  const inviteParent = useWatch({ control, name: "invite_parent" });
  const inviteStudent = useWatch({ control, name: "invite_student" });
  const showStudentTz = !!tz && tz !== APP_TIMEZONE;

  // When subjects are picked, fill empty schedule subjects with the first one.
  useEffect(() => {
    if (!subjects.length) return;
    const slots = form.getValues("schedules");
    slots.forEach((slot, i) => {
      if (!slot.subject) setValue(`schedules.${i}.subject`, subjects[0]!, { shouldDirty: true });
    });
  }, [subjects, form, setValue]);

  const onSubmit = handleSubmit(
    (values) => {
      startTransition(async () => {
        const res = await saveStudent(values);
        if (res.ok) {
          toast.success(res.message ?? "Saved", {
            description: values.status === "active" && values.schedules.length ? "Classes are on the calendar until the end of the month (at least 4 weeks)." : undefined,
          });
          if (res.warning) toast.warning(res.warning, { duration: 8000 });
          onOpenChange(false);
        } else toast.error(res.error);
      });
    },
    () => toast.error("Please fix the highlighted fields."),
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit ${student.full_name}` : "Add student"}</DialogTitle>
          <DialogDescription>Profile, Meet link, fees and weekly timetable, all in one place.</DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
          <DialogBody className="space-y-7">
            {/* Profile */}
            <Section title="Profile">
              <Field label="Full name" htmlFor="full_name" error={errors.full_name?.message} className="sm:col-span-2" required>
                <Input id="full_name" autoComplete="off" placeholder="e.g. Aarav Sharma" {...register("full_name")} aria-invalid={!!errors.full_name} />
              </Field>
              <Field label="Grade / class" required>
                <Controller
                  control={control}
                  name="grade"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger aria-label="Grade">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {GRADES.map((g) => (
                          <SelectItem key={g} value={g}>
                            <span className="inline-flex items-center gap-2">
                              <span className={cn("size-2 rounded-full", gradeStyle(g).dot)} />
                              {gradeStyle(g).label}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field label="Board" required>
                <Controller
                  control={control}
                  name="board"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {BOARDS.map((b) => (
                          <SelectItem key={b} value={b}>
                            {b === "State" ? "State Board" : b}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field label="Subjects" error={errors.subjects?.message} className="sm:col-span-2" required>
                <Controller
                  control={control}
                  name="subjects"
                  render={({ field }) => (
                    <SubjectsInput value={field.value ?? []} onChange={field.onChange} invalid={!!errors.subjects} />
                  )}
                />
              </Field>
              {isEdit && (
                <Field label="Status" hint="Paused or completed students have no upcoming classes" className="sm:col-span-2">
                  <Controller
                    control={control}
                    name="status"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className="sm:max-w-60">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STUDENT_STATUSES.map((s) => (
                            <SelectItem key={s} value={s}>
                              {STUDENT_STATUS_STYLES[s].label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
              )}
            </Section>

            {/* Location & contact */}
            <Section title="Location & contact">
              <Field label="City / location" htmlFor="city">
                <Input id="city" placeholder="e.g. Pune" {...register("city_location")} />
              </Field>
              <Field label="Student phone" htmlFor="student_phone" error={errors.student_phone?.message}>
                <Input id="student_phone" type="tel" inputMode="tel" placeholder="98765 43210" {...register("student_phone")} />
              </Field>
              <Field
                label="Parent phone (WhatsApp)"
                htmlFor="parent_phone"
                error={errors.parent_phone?.message}
                hint="Used for fee reminders. Add country code if outside India."
              >
                <Input id="parent_phone" type="tel" inputMode="tel" placeholder="98765 43210" {...register("parent_phone")} />
              </Field>
              <Field label="Student email" htmlFor="student_email" error={errors.student_email?.message}>
                <Input id="student_email" type="email" inputMode="email" autoComplete="off" placeholder="student@gmail.com" {...register("student_email")} aria-invalid={!!errors.student_email} />
              </Field>
              <Field label="Parent email" htmlFor="parent_email" error={errors.parent_email?.message}>
                <Input id="parent_email" type="email" inputMode="email" autoComplete="off" placeholder="parent@gmail.com" {...register("parent_email")} aria-invalid={!!errors.parent_email} />
              </Field>
            </Section>

            {/* Meet link */}
            <Section title="Google Meet link">
              <Field
                label="Dedicated Meet link (optional)"
                htmlFor="gmeet_link"
                error={errors.gmeet_link?.message}
                hint="One link works for every class and stays active as long as it is used at least once a year. You can also create a new link for any single class from the calendar."
                className="sm:col-span-2"
              >
                <div className="flex gap-2">
                  <Input
                    id="gmeet_link"
                    type="url"
                    inputMode="url"
                    placeholder="https://meet.google.com/abc-defg-hij"
                    {...register("gmeet_link")}
                    aria-invalid={!!errors.gmeet_link}
                  />
                  <Button asChild type="button" variant="outline" className="shrink-0">
                    <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer" title="Create a new Meet link">
                      <ExternalLink />
                      <span className="hidden sm:inline">New Meet</span>
                    </a>
                  </Button>
                </div>
              </Field>
            </Section>

            {/* Fees */}
            <Section title="Fee structure">
              <Field label="Fee type">
                <Controller
                  control={control}
                  name="fee_type"
                  render={({ field }) => (
                    <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
                      {(["monthly", "per_session"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => field.onChange(t)}
                          aria-pressed={field.value === t}
                          className={cn(
                            "h-9 rounded-md text-sm font-medium text-slate-600 transition sm:h-8",
                            field.value === t && "bg-card text-slate-900 shadow-xs",
                          )}
                        >
                          {t === "monthly" ? "Monthly" : "Per session"}
                        </button>
                      ))}
                    </div>
                  )}
                />
              </Field>
              <Field
                label={feeType === "monthly" ? "Amount per month" : "Amount per class"}
                htmlFor="fee_amount"
                error={errors.fee_amount?.message}
                required
              >
                <div className="relative">
                  <IndianRupee className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="fee_amount"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={50}
                    placeholder="3000"
                    className="pl-8"
                    {...register("fee_amount")}
                    aria-invalid={!!errors.fee_amount}
                  />
                </div>
              </Field>
            </Section>

            {/* Weekly schedule */}
            <section className="space-y-3">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Weekly classes</h3>
                  <p className="text-xs text-muted-foreground">
                    Classes are created automatically until the end of the month (at least 4 weeks ahead).
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={fields.length >= 14}
                  onClick={() => {
                    const last = form.getValues("schedules").at(-1);
                    append({
                      id: "",
                      day_of_week: last ? DAY_ORDER[(DAY_ORDER.indexOf(Number(last.day_of_week)) + 2) % 7]! : 1,
                      start_time: last?.start_time ?? "17:00",
                      duration_minutes: Number(last?.duration_minutes ?? 60),
                      subject: subjects[0] ?? "",
                    });
                  }}
                >
                  <CalendarPlus />
                  Add slot
                </Button>
              </div>

              <div className="grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 sm:items-start">
                <Field label="Your time zone">
                  <div className="flex h-10 items-center rounded-lg border bg-card px-3 text-sm text-slate-600 sm:h-9">
                    {TIMEZONE_OPTIONS.find((t) => t.value === APP_TIMEZONE)?.label ?? APP_TIMEZONE}
                  </div>
                </Field>
                <Field label="Student's time zone" hint={showStudentTz ? "Both times are shown for each class below" : "Same as yours"}>
                  <Controller
                    control={control}
                    name="timezone"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger aria-label="Student's time zone">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TIMEZONE_OPTIONS.some((t) => t.value === field.value) ? null : (
                            <SelectItem value={field.value}>{field.value}</SelectItem>
                          )}
                          {TIMEZONE_OPTIONS.map((t) => (
                            <SelectItem key={t.value} value={t.value}>
                              {t.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </Field>
              </div>

              {fields.length === 0 ? (
                <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
                  No weekly classes. Add a slot, or use extra classes from the calendar.
                </p>
              ) : (
                <ul className="space-y-2">
                  {fields.map((f, i) => {
                    const slotErrors = errors.schedules?.[i];
                    const current = slots?.[i]?.subject;
                    const slotDay = Number(slots?.[i]?.day_of_week ?? 1);
                    const slotTime = String(slots?.[i]?.start_time ?? "");
                    const theirs = showStudentTz ? slotInStudentTz(slotDay, slotTime, tz) : null;
                    const subjectOptions = current && !subjects.includes(current) ? [...subjects, current] : subjects;
                    return (
                      <li
                        key={f.id}
                        className={cn("grid grid-cols-2 gap-2 rounded-xl border border-l-4 bg-slate-50/50 p-3 sm:grid-cols-[1fr_1fr_1fr_1.3fr_auto] sm:items-start", gradeStyle(grade).bar)}
                      >
                        <Controller
                          control={control}
                          name={`schedules.${i}.day_of_week`}
                          render={({ field }) => (
                            <Select value={String(field.value)} onValueChange={(v) => field.onChange(Number(v))}>
                              <SelectTrigger aria-label="Day">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {DAY_ORDER.map((d) => (
                                  <SelectItem key={d} value={String(d)}>
                                    {DAYS[d]!.long}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        />
                        <div className="flex items-center gap-1.5">
                          <Input type="time" step={300} aria-label={`Start time (${tzShortLabel(APP_TIMEZONE)})`} {...register(`schedules.${i}.start_time`)} aria-invalid={!!slotErrors?.start_time} className="min-w-0" />
                          <span className="shrink-0 text-[10px] font-semibold text-slate-400">{tzShortLabel(APP_TIMEZONE)}</span>
                        </div>
                        <Controller
                          control={control}
                          name={`schedules.${i}.duration_minutes`}
                          render={({ field }) => (
                            <Select value={String(field.value)} onValueChange={(v) => field.onChange(Number(v))}>
                              <SelectTrigger aria-label="Duration">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {[...new Set([...DURATIONS, Number(field.value)])].sort((a, b) => a - b).map((d) => (
                                  <SelectItem key={d} value={String(d)}>
                                    {formatDuration(d)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        />
                        <Controller
                          control={control}
                          name={`schedules.${i}.subject`}
                          render={({ field }) =>
                            subjectOptions.length ? (
                              <Select value={field.value || undefined} onValueChange={field.onChange}>
                                <SelectTrigger aria-label="Subject" aria-invalid={!!slotErrors?.subject}>
                                  <SelectValue placeholder="Subject" />
                                </SelectTrigger>
                                <SelectContent>
                                  {subjectOptions.map((s) => (
                                    <SelectItem key={s} value={s}>
                                      {s}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <Input placeholder="Pick subjects above" disabled aria-invalid={!!slotErrors?.subject} />
                            )
                          }
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="col-span-2 w-full text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:col-span-1 sm:w-auto"
                          onClick={() => remove(i)}
                          aria-label="Remove slot"
                        >
                          <Trash2 />
                          <span className="sm:hidden">Remove</span>
                        </Button>
                        {theirs && (
                          <div className="col-span-full flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-indigo-200 bg-indigo-50/60 px-3 py-2 text-xs text-indigo-900">
                            <span className="font-medium">Student time ({tzShortLabel(tz)}):</span>
                            <span>{DAYS[theirs.dayOfWeek]!.long}</span>
                            <Input
                              type="time"
                              step={300}
                              value={theirs.time}
                              aria-label={`Start time in ${tzShortLabel(tz)}`}
                              className="h-8 w-32 bg-card sm:h-8"
                              onChange={(e) => {
                                const next = studentTimeToSlot(slotDay, slotTime, e.target.value, tz);
                                if (!next) return;
                                setValue(`schedules.${i}.day_of_week`, next.dayOfWeek, { shouldDirty: true });
                                setValue(`schedules.${i}.start_time`, next.time, { shouldDirty: true, shouldValidate: true });
                              }}
                            />
                            <span className="text-indigo-700/80">
                              = {DAYS[slotDay]?.short} {slotTime ? formatClockTime(slotTime) : ""} {tzShortLabel(APP_TIMEZONE)} for you
                              {theirs.dayShift && " (different day)"}
                            </span>
                          </div>
                        )}
                        {(slotErrors?.subject || slotErrors?.start_time || slotErrors?.duration_minutes) && (
                          <p className="col-span-full text-xs font-medium text-destructive">
                            {slotErrors.subject?.message ?? slotErrors.start_time?.message ?? slotErrors.duration_minutes?.message}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Calendar invite */}
            <section className="space-y-3">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Mail className="size-4 text-slate-400" /> Calendar invite
                </h3>
                <p className="text-xs text-muted-foreground">
                  Sends a recurring Google/Outlook calendar invite with the Meet link and both time zones. Re-sent only when
                  the timetable, link or emails change.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="radiogroup" aria-label="Calendar invite">
                {(
                  [
                    { label: "Don't send", parent: false, student: false },
                    { label: "Parent", parent: true, student: false },
                    { label: "Student", parent: false, student: true },
                    { label: "Both", parent: true, student: true },
                  ] as const
                ).map((o) => {
                  const active = !!inviteParent === o.parent && !!inviteStudent === o.student;
                  return (
                    <button
                      key={o.label}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setValue("invite_parent", o.parent, { shouldDirty: true, shouldValidate: formState.isSubmitted });
                        setValue("invite_student", o.student, { shouldDirty: true, shouldValidate: formState.isSubmitted });
                      }}
                      className={cn(
                        "h-10 rounded-lg border text-sm font-medium text-slate-600 transition sm:h-9",
                        active ? "border-primary bg-primary text-white" : "bg-card hover:bg-slate-50",
                      )}
                    >
                      {o.label === "Don't send" ? o.label : `Send to ${o.label.toLowerCase()}`}
                    </button>
                  );
                })}
              </div>
              {(inviteParent || inviteStudent) && !emailEnabled && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Email is not set up yet, so the invite will not go out. Add the SMTP settings from the README (takes 5
                  minutes with Gmail).
                </p>
              )}
            </section>

            <Field label="Notes" htmlFor="notes" hint="Private. Only you can see this.">
              <Textarea id="notes" rows={3} placeholder="Strengths, weak topics, exam dates…" {...register("notes")} />
            </Field>
          </DialogBody>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              {isEdit ? "Save changes" : "Add student"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}
