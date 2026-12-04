"use client";

import { useState } from "react";
import { Eye } from "lucide-react";
import { GradeBadge, HomeworkStateBadge } from "@/components/shared/badges";
import { StudentAvatar } from "@/components/shared/student-avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { APP_TIMEZONE } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import { formatMarks } from "@/lib/format";
import type { HomeworkStudentRow } from "@/lib/data/academics";
import type { Homework, HomeworkState } from "@/lib/types";
import { ReviewDialog } from "./review-panel";

type Filter = "all" | "submitted" | "reviewed" | "missing";

export function SubmissionsTable({ homework, rows }: { homework: Homework; rows: HomeworkStudentRow[] }) {
  const [filter, setFilter] = useState<Filter>(rows.some((r) => r.submission?.status === "submitted") ? "submitted" : "all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialogKey, setDialogKey] = useState(0);
  const isPast = new Date(homework.due_at) < new Date();

  const stateOf = (r: HomeworkStudentRow): HomeworkState => r.submission?.status ?? (isPast ? "overdue" : "pending");
  const shown = rows.filter((r) => {
    const s = stateOf(r);
    if (filter === "submitted") return s === "submitted";
    if (filter === "reviewed") return s === "approved" || s === "needs_revision" || s === "rejected";
    if (filter === "missing") return !r.submission;
    return true;
  });
  const queue = rows.filter((r) => r.submission?.status === "submitted");
  const openRow = rows.find((r) => r.student.id === openId) ?? null;

  function open(id: string) {
    setOpenId(id);
    setDialogKey((k) => k + 1);
  }
  function next() {
    const remaining = queue.filter((r) => r.student.id !== openId);
    if (remaining[0]) open(remaining[0].student.id);
    else setOpenId(null);
  }

  return (
    <div className="space-y-3">
      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
        <TabsList>
          <TabsTrigger value="submitted">To review ({queue.length})</TabsTrigger>
          <TabsTrigger value="reviewed">Reviewed</TabsTrigger>
          <TabsTrigger value="missing">Not handed in ({rows.filter((r) => !r.submission).length})</TabsTrigger>
          <TabsTrigger value="all">All ({rows.length})</TabsTrigger>
        </TabsList>
      </Tabs>
      <Card className="overflow-hidden">
        {shown.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">Nobody here.</p>
        ) : (
          <ul className="divide-y">
            {shown.map((r) => {
              const sub = r.submission;
              const late = sub ? new Date(sub.submitted_at) > new Date(homework.due_at) : false;
              return (
                <li key={r.student.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <StudentAvatar name={r.student.full_name} grade={r.student.grade} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{r.student.full_name}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <GradeBadge grade={r.student.grade} />
                        {sub ? (
                          <span>
                            {formatDateInTz(sub.submitted_at, "d MMM, h:mm a", APP_TIMEZONE)} · {sub.files.length} photo{sub.files.length === 1 ? "" : "s"}
                            {sub.attempt > 1 ? ` · attempt ${sub.attempt}` : ""}
                            {sub.score != null ? ` · ${formatMarks(sub.score)}${homework.max_score ? `/${formatMarks(homework.max_score)}` : ""}` : ""}
                          </span>
                        ) : (
                          <span>Nothing handed in yet</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <HomeworkStateBadge state={stateOf(r)} late={late} />
                    {sub && (
                      <Button size="sm" variant={sub.status === "submitted" ? "default" : "outline"} onClick={() => open(r.student.id)}>
                        <Eye /> {sub.status === "submitted" ? "Review" : "View"}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <ReviewDialog key={dialogKey} row={openRow} homework={homework} onClose={() => setOpenId(null)} onNext={openRow?.submission?.status === "submitted" ? next : undefined} />
    </div>
  );
}
