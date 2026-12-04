"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { StudentPicker, type PickerStudent } from "@/components/shared/student-picker";
import { createWorksheet } from "@/lib/actions/worksheets";
import { randomId, removeUploaded, uploadFile } from "@/lib/client/upload";
import { BOARDS, GRADES, MATERIAL_ACCEPT, MATERIAL_MAX_BYTES, MATERIAL_MIME_TYPES, SUBJECT_SUGGESTIONS } from "@/lib/constants";
import { formatBytes, safeFileName } from "@/lib/format";
import type { Board, Grade } from "@/lib/types";

export function WorksheetUploadDialog({ open, onOpenChange, roster }: { open: boolean; onOpenChange: (o: boolean) => void; roster: PickerStudent[] }) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [grade, setGrade] = useState<Grade>("10th");
  const [board, setBoard] = useState<Board | "all">("CBSE");
  const [description, setDescription] = useState("");
  // Everyone in the grade + board can see it, except students unticked here.
  const [hidden, setHidden] = useState<string[]>([]);
  const classStudents = useMemo(() => roster.filter((s) => s.grade === grade && (board === "all" || s.board === board)), [roster, grade, board]);
  const visible = classStudents.filter((s) => !hidden.includes(s.id)).map((s) => s.id);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLInputElement>(null);

  function pick(f: File | undefined) {
    if (!f) return;
    if (f.size > MATERIAL_MAX_BYTES) return void toast.error(`File is too large (max ${formatBytes(MATERIAL_MAX_BYTES)}).`);
    if (f.type && !MATERIAL_MIME_TYPES.includes(f.type)) return void toast.error("Use a PDF, image, Word, PowerPoint or Excel file.");
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 160));
  }

  function submit() {
    if (!file) return;
    start(async () => {
      let path = "";
      try {
        path = await uploadFile("materials", `worksheets/${grade}/${randomId()}/${safeFileName(file.name)}`, file, file.type || "application/octet-stream");
      } catch (e) {
        return void toast.error((e as Error).message);
      }
      const res = await createWorksheet({
        title,
        subject,
        grade,
        board,
        description,
        file_path: path,
        file_name: file.name.slice(0, 200),
        mime_type: file.type,
        size_bytes: file.size,
        excluded_student_ids: hidden.filter((id) => classStudents.some((s) => s.id === id)),
      });
      if (!res.ok) {
        await removeUploaded("materials", [path]);
        return void toast.error(res.error);
      }
      toast.success(res.message ?? "Uploaded");
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Upload a worksheet</DialogTitle>
          <DialogDescription>Shared with the chosen grade and board. You can hide it from some students.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pick(e.dataTransfer.files?.[0]);
            }}
            onClick={() => ref.current?.click()}
            className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition ${dragging ? "border-blue-600 bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}
          >
            <FileUp className="size-7 text-slate-400" />
            {file ? (
              <p className="text-sm font-medium text-slate-900">
                {file.name} <span className="font-normal text-muted-foreground">({formatBytes(file.size)})</span>
              </p>
            ) : (
              <p className="text-sm text-slate-600">
                <span className="font-medium text-primary">Choose a file</span> or drag it here
                <span className="block text-xs text-muted-foreground">PDF, image, Word, PowerPoint or Excel · up to 25 MB</span>
              </p>
            )}
            <input ref={ref} type="file" accept={MATERIAL_ACCEPT} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          </div>
          <Field label="Title" htmlFor="ws-title" required>
            <Input id="ws-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder="e.g. Quadratic equations practice set" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Subject" htmlFor="ws-subject" required>
              <Input id="ws-subject" list="ws-subjects" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={60} placeholder="Mathematics" />
              <datalist id="ws-subjects">
                {SUBJECT_SUGGESTIONS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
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
                  {BOARDS.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                  <SelectItem value="all">All boards</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">Who can see it?</p>
            <p className="text-xs text-muted-foreground">Everyone in {grade}{board === "all" ? "" : ` ${board}`}. Untick anyone who should not see it.</p>
            <StudentPicker
              students={classStudents}
              selected={visible}
              onChange={(ids) => setHidden(classStudents.filter((s) => !ids.includes(s.id)).map((s) => s.id))}
              label="Can see"
            />
          </div>
          <Field label="Note for students (optional)" htmlFor="ws-desc">
            <Textarea id="ws-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending || !file || !title.trim() || !subject.trim()}>
            {pending && <Loader2 className="animate-spin" />}
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
