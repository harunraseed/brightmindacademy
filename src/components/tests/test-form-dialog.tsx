"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { StudentPicker, type PickerStudent } from "@/components/shared/student-picker";
import { saveTest } from "@/lib/actions/tests";
import { APP_TIMEZONE, BOARDS, GRADES, SUBJECT_SUGGESTIONS } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import type { Board, Grade, Test } from "@/lib/types";

export function TestFormDialog({
  open,
  onOpenChange,
  editing,
  roster,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing?: Test | null;
  roster: PickerStudent[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [subject, setSubject] = useState(editing?.subject ?? "");
  const [grade, setGrade] = useState<Grade>(editing?.grade ?? "10th");
  const [board, setBoard] = useState<Board | "all">(editing ? (editing.board ?? "all") : "all");
  const [date, setDate] = useState(editing?.test_date ?? formatDateInTz(new Date(), "yyyy-MM-dd", APP_TIMEZONE));
  const [max, setMax] = useState(editing ? String(editing.max_marks) : "50");
  const [description, setDescription] = useState(editing?.description ?? "");
  // Tests are given to chosen students. Older tests for "the whole class" open with that class ticked.
  const [picked, setPicked] = useState<string[]>(() =>
    editing
      ? (editing.student_ids ??
        roster.filter((s) => s.grade === editing.grade && (editing.board === null || s.board === editing.board)).map((s) => s.id))
      : [],
  );
  const classStudents = useMemo(() => roster.filter((s) => s.grade === grade && (board === "all" || s.board === board)), [roster, grade, board]);
  const chosen = picked.filter((id) => classStudents.some((s) => s.id === id));
  const [pending, start] = useTransition();

  function submit() {
    start(async () => {
      const res = await saveTest({ id: editing?.id ?? "", title, subject, grade, board, test_date: date, max_marks: Number(max), description, student_ids: chosen });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? "Saved");
      onOpenChange(false);
      if (!editing && res.data) router.push(`/tests/${res.data.id}`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit test" : "New test"}</DialogTitle>
          <DialogDescription>Choose the students who take it. After saving, enter their marks.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4 sm:grid-cols-2">
          <Field label="Test name" htmlFor="t-title" className="sm:col-span-2" required>
            <Input id="t-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder="e.g. Unit test 3: Trigonometry" />
          </Field>
          <Field label="Subject" htmlFor="t-subject" required>
            <Input id="t-subject" list="t-subjects" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={60} placeholder="Mathematics" />
            <datalist id="t-subjects">
              {SUBJECT_SUGGESTIONS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          <Field label="Date" htmlFor="t-date" required>
            <Input id="t-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Grade" required>
            <Select value={grade} onValueChange={(v) => setGrade(v as Grade)}>
              <SelectTrigger aria-label="Grade">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GRADES.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Board" required>
            <Select value={board} onValueChange={(v) => setBoard(v as Board | "all")}>
              <SelectTrigger aria-label="Board">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All boards</SelectItem>
                {BOARDS.map((b) => (
                  <SelectItem key={b} value={b}>
                    {b}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Maximum marks" htmlFor="t-max" required>
            <Input id="t-max" type="number" inputMode="decimal" min={1} max={1000} step="0.5" value={max} onChange={(e) => setMax(e.target.value)} />
          </Field>
          <div className="space-y-2 sm:col-span-2">
            <p className="text-sm font-medium text-slate-700">
              Which students take this test? <span className="text-rose-500">*</span>
            </p>
            <StudentPicker students={classStudents} selected={picked} onChange={setPicked} label={`${grade}${board === "all" ? "" : ` ${board}`}`} />
          </div>
          <Field label="Syllabus / notes (optional)" htmlFor="t-desc" className="sm:col-span-2">
            <Textarea id="t-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending || !title.trim() || !subject.trim() || !Number(max) || chosen.length === 0}>
            {pending && <Loader2 className="animate-spin" />}
            {editing ? "Save" : "Create and enter marks"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
