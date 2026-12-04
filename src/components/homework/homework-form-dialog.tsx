"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { Loader2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { StudentPicker } from "@/components/shared/student-picker";
import { saveHomework } from "@/lib/actions/homework";
import { removeUploaded, randomId, uploadFile } from "@/lib/client/upload";
import { APP_TIMEZONE, BOARDS, GRADES, MATERIAL_ACCEPT, MATERIAL_MAX_BYTES, MATERIAL_MIME_TYPES, SUBJECT_SUGGESTIONS } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import { formatBytes, safeFileName } from "@/lib/format";
import type { Board, Grade, Homework } from "@/lib/types";
import type { RosterStudent } from "@/lib/data/academics";

type BoardChoice = Board | "all";

export function HomeworkFormDialog({
  open,
  onOpenChange,
  roster,
  editing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  roster: RosterStudent[];
  editing?: Homework | null;
  onSaved?: (id: string) => void;
}) {
  const [title, setTitle] = useState(editing?.title ?? "");
  const [subject, setSubject] = useState(editing?.subject ?? "");
  const [grade, setGrade] = useState<Grade>(editing?.grade ?? (roster[0]?.grade as Grade) ?? "10th");
  const [board, setBoard] = useState<BoardChoice>(editing ? (editing.board ?? "all") : "all");
  // Homework is always given to chosen students. Older homework given to "the whole class" opens with that class ticked.
  const [picked, setPicked] = useState<string[]>(() =>
    editing
      ? (editing.student_ids ??
        roster.filter((s) => s.grade === editing.grade && (editing.board === null || s.board === editing.board)).map((s) => s.id))
      : [],
  );
  const [dueDate, setDueDate] = useState(() =>
    formatDateInTz(editing ? editing.due_at : new Date(Date.now() + 24 * 3600 * 1000), "yyyy-MM-dd", APP_TIMEZONE),
  );
  const [dueTime, setDueTime] = useState(editing ? formatDateInTz(editing.due_at, "HH:mm", APP_TIMEZONE) : "20:00");
  const [maxScore, setMaxScore] = useState(editing?.max_score ? String(editing.max_score) : "");
  const [instructions, setInstructions] = useState(editing?.instructions ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [removeExisting, setRemoveExisting] = useState(false);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const classStudents = useMemo(
    () => roster.filter((s) => s.grade === grade && (board === "all" || s.board === board)),
    [roster, grade, board],
  );

  function onFile(f: File | undefined) {
    if (!f) return;
    if (f.size > MATERIAL_MAX_BYTES) return void toast.error(`File is too large (max ${formatBytes(MATERIAL_MAX_BYTES)}).`);
    if (f.type && !MATERIAL_MIME_TYPES.includes(f.type)) return void toast.error("Use a PDF, image, Word, PowerPoint or Excel file.");
    setFile(f);
  }

  function submit() {
    start(async () => {
      let attachment_path = "";
      try {
        if (file) attachment_path = await uploadFile("materials", `homework/${randomId()}/${safeFileName(file.name)}`, file, file.type || "application/octet-stream");
      } catch (e) {
        return void toast.error((e as Error).message);
      }
      const res = await saveHomework({
        id: editing?.id ?? "",
        title,
        subject,
        grade,
        board,
        assign_to: "students",
        student_ids: picked.filter((id) => classStudents.some((s) => s.id === id)),
        due_date: dueDate,
        due_time: dueTime,
        instructions,
        max_score: maxScore === "" ? "" : Number(maxScore),
        attachment_path,
        attachment_name: file?.name ?? "",
        remove_attachment: removeExisting && !file,
      });
      if (!res.ok) {
        if (attachment_path) await removeUploaded("materials", [attachment_path]);
        return void toast.error(res.error);
      }
      toast.success(res.message ?? "Saved");
      onOpenChange(false);
      onSaved?.(res.data!.id);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit homework" : "Post homework"}</DialogTitle>
          <DialogDescription>Only the students you tick see it. They upload photos of their work and you review it here.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" htmlFor="hw-title" className="sm:col-span-2" required>
            <Input id="hw-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Exercise 5.2, questions 1 to 10" maxLength={160} />
          </Field>
          <Field label="Subject" htmlFor="hw-subject" required>
            <Input id="hw-subject" list="hw-subjects" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Mathematics" maxLength={60} />
            <datalist id="hw-subjects">
              {SUBJECT_SUGGESTIONS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          <div className="grid grid-cols-2 gap-3">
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
              <Select value={board} onValueChange={(v) => setBoard(v as BoardChoice)}>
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
          </div>

          <div className="space-y-2 sm:col-span-2">
            <p className="text-sm font-medium text-slate-700">
              Which students? <span className="text-rose-500">*</span>
            </p>
            <StudentPicker students={classStudents} selected={picked} onChange={setPicked} label={`${grade}${board === "all" ? "" : ` ${board}`}`} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Due date" htmlFor="hw-date" required>
              <Input id="hw-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
            <Field label="Time" htmlFor="hw-time" required>
              <Input id="hw-time" type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
            </Field>
          </div>
          <Field label="Max score (optional)" htmlFor="hw-max" hint="Leave empty if you only approve or send back.">
            <Input id="hw-max" type="number" min={0} max={1000} step="0.5" inputMode="decimal" value={maxScore} onChange={(e) => setMaxScore(e.target.value)} placeholder="e.g. 10" />
          </Field>

          <Field label="Instructions" htmlFor="hw-ins" className="sm:col-span-2">
            <Textarea id="hw-ins" rows={4} value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={5000} placeholder="What to do, page numbers, how to show working…" />
          </Field>

          <div className="space-y-2 sm:col-span-2">
            <p className="text-sm font-medium text-slate-700">Attachment (optional)</p>
            {file ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                <span className="truncate">
                  <Paperclip className="mr-1.5 inline size-4 text-slate-400" />
                  {file.name} <span className="text-muted-foreground">({formatBytes(file.size)})</span>
                </span>
                <Button size="icon-sm" variant="ghost" onClick={() => setFile(null)} aria-label="Remove file">
                  <X />
                </Button>
              </div>
            ) : editing?.attachment_name && !removeExisting ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                <span className="truncate">
                  <Paperclip className="mr-1.5 inline size-4 text-slate-400" />
                  {editing.attachment_name}
                </span>
                <Button size="sm" variant="ghost" onClick={() => setRemoveExisting(true)}>
                  Remove
                </Button>
              </div>
            ) : null}
            <input ref={fileRef} type="file" accept={MATERIAL_ACCEPT} className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Paperclip /> {file || (editing?.attachment_name && !removeExisting) ? "Replace file" : "Attach a worksheet or image"}
            </Button>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={pending || !title.trim() || !subject.trim() || !picked.some((id) => classStudents.some((s) => s.id === id))}
          >
            {pending && <Loader2 className="animate-spin" />}
            {editing ? "Save changes" : "Post homework"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
