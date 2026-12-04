"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Loader2, Pencil, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Distribution } from "@/components/charts/simple-charts";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { StudentAvatar } from "@/components/shared/student-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { deleteTest, saveMarks } from "@/lib/actions/tests";
import { formatMarks } from "@/lib/format";
import type { RosterStudent } from "@/lib/data/academics";
import type { Test, TestResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TestFormDialog } from "./test-form-dialog";

type Row = { marks: string; absent: boolean; remarks: string };

export function MarksSheet({
  test,
  students,
  results,
  roster,
}: {
  test: Test;
  students: RosterStudent[];
  results: Record<string, TestResult>;
  roster: RosterStudent[];
}) {
  const router = useRouter();
  const initial = useMemo(
    () =>
      Object.fromEntries(
        students.map((s) => {
          const r = results[s.id];
          return [s.id, { marks: r?.marks != null ? String(r.marks) : "", absent: r?.is_absent ?? false, remarks: r?.remarks ?? "" }];
        }),
      ) as Record<string, Row>,
    [students, results],
  );
  const [rows, setRows] = useState(initial);
  const [pending, start] = useTransition();
  const [editOpen, setEditOpen] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const dirty = JSON.stringify(rows) !== JSON.stringify(initial);
  const percents = students
    .map((s) => rows[s.id]!)
    .filter((r) => !r.absent && r.marks !== "" && !Number.isNaN(Number(r.marks)))
    .map((r) => (Number(r.marks) / test.max_marks) * 100);
  const avg = percents.length ? percents.reduce((a, b) => a + b, 0) / percents.length : null;
  const invalid = students.some((s) => {
    const m = rows[s.id]!.marks;
    return m !== "" && (Number.isNaN(Number(m)) || Number(m) < 0 || Number(m) > test.max_marks);
  });

  function set(id: string, patch: Partial<Row>) {
    setRows((r) => ({ ...r, [id]: { ...r[id]!, ...patch } }));
  }

  function save() {
    start(async () => {
      const res = await saveMarks({
        test_id: test.id,
        rows: students.map((s) => {
          const r = rows[s.id]!;
          return { student_id: s.id, marks: r.absent || r.marks === "" ? "" : Number(r.marks), is_absent: r.absent, remarks: r.remarks };
        }),
      });
      if (res.ok) {
        toast.success(res.message ?? "Saved");
        router.refresh();
      } else toast.error(res.error);
    });
  }

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card className="overflow-hidden lg:col-span-2">
        <CardHeader className="flex-row items-center justify-between border-b">
          <CardTitle>Marks (out of {formatMarks(test.max_marks)})</CardTitle>
          <Button onClick={save} disabled={pending || !dirty || invalid}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />} Save marks
          </Button>
        </CardHeader>
        {students.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No students chosen for this test. Use Edit test to choose them.</p>
        ) : (
          <ul className="divide-y">
            {students.map((s, i) => {
              const r = rows[s.id]!;
              const bad = r.marks !== "" && (Number.isNaN(Number(r.marks)) || Number(r.marks) < 0 || Number(r.marks) > test.max_marks);
              const pct = !r.absent && r.marks !== "" && !bad ? Math.round((Number(r.marks) / test.max_marks) * 100) : null;
              return (
                <li key={s.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_auto] sm:items-center sm:px-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <StudentAvatar name={s.full_name} grade={s.grade} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{s.full_name}</p>
                      <Input
                        value={r.remarks}
                        onChange={(e) => set(s.id, { remarks: e.target.value })}
                        maxLength={500}
                        placeholder="Remark (optional)"
                        className="mt-1 h-8 text-xs sm:h-8"
                        aria-label={`Remark for ${s.full_name}`}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min={0}
                      max={test.max_marks}
                      value={r.absent ? "" : r.marks}
                      disabled={r.absent}
                      onChange={(e) => set(s.id, { marks: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          (document.querySelectorAll<HTMLInputElement>("input[data-marks]")[i + 1])?.focus();
                        }
                      }}
                      data-marks
                      aria-invalid={bad || undefined}
                      className="w-24 text-right tabular-nums"
                      aria-label={`Marks for ${s.full_name}`}
                      placeholder="-"
                    />
                    <span className={cn("w-12 text-right text-sm font-semibold tabular-nums", pct === null ? "text-slate-300" : pct >= 70 ? "text-emerald-700" : pct >= 50 ? "text-amber-700" : "text-rose-700")}>
                      {pct === null ? "-" : `${pct}%`}
                    </span>
                    <label className="flex items-center gap-1.5 text-xs text-slate-600">
                      <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={r.absent} onChange={(e) => set(s.id, { absent: e.target.checked })} />
                      Absent
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <div className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Class summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-3 gap-3 text-center">
              <div>
                <dt className="text-xs text-muted-foreground">Average</dt>
                <dd className="text-lg font-semibold text-slate-900 tabular-nums">{avg === null ? "-" : `${Math.round(avg)}%`}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Highest</dt>
                <dd className="text-lg font-semibold text-slate-900 tabular-nums">{percents.length ? `${Math.round(Math.max(...percents))}%` : "-"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Lowest</dt>
                <dd className="text-lg font-semibold text-slate-900 tabular-nums">{percents.length ? `${Math.round(Math.min(...percents))}%` : "-"}</dd>
              </div>
            </dl>
            <Distribution percents={percents} />
          </CardContent>
        </Card>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil /> Edit test
          </Button>
          <Button
            variant="ghost"
            className="text-rose-700 hover:bg-rose-50"
            disabled={deleting}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 /> Delete
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete "${test.title}"?`}
        description="All marks for this test are deleted too, and it disappears from reports. This cannot be undone."
        onConfirm={() =>
          startDelete(async () => {
            const res = await deleteTest(test.id);
            if (res.ok) {
              toast.success("Test deleted");
              router.push("/tests");
            } else toast.error(res.error);
          })
        }
      />
      <TestFormDialog key={String(editOpen)} open={editOpen} onOpenChange={setEditOpen} editing={test} roster={roster} />
    </div>
  );
}
