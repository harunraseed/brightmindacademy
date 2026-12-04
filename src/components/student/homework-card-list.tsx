"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarClock, ChevronRight, MessageSquareText, Paperclip } from "lucide-react";
import { HomeworkStateBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { APP_TIMEZONE } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import { formatMarks } from "@/lib/format";
import type { MyHomework } from "@/lib/data/portal";
import { cn } from "@/lib/utils";

type Filter = "todo" | "submitted" | "reviewed";

const isTodo = (h: MyHomework) => h.state === "pending" || h.state === "overdue" || h.state === "needs_revision" || h.state === "rejected";

export function StudentHomeworkList({ items }: { items: MyHomework[] }) {
  const todo = items.filter(isTodo).sort((a, b) => a.due_at.localeCompare(b.due_at));
  const submitted = items.filter((h) => h.state === "submitted");
  const reviewed = items.filter((h) => h.state === "approved");
  const [filter, setFilter] = useState<Filter>(todo.length ? "todo" : submitted.length ? "submitted" : "reviewed");
  const shown = filter === "todo" ? todo : filter === "submitted" ? submitted : reviewed;

  return (
    <div className="space-y-4">
      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
        <TabsList>
          <TabsTrigger value="todo">To do ({todo.length})</TabsTrigger>
          <TabsTrigger value="submitted">Waiting for review ({submitted.length})</TabsTrigger>
          <TabsTrigger value="reviewed">Approved ({reviewed.length})</TabsTrigger>
        </TabsList>
      </Tabs>
      {shown.length === 0 ? (
        <Card>
          <EmptyState
            illustration="relax"
            title={filter === "todo" ? "Nothing to do. Great job!" : filter === "submitted" ? "Nothing waiting" : "No approved homework yet"}
            description={filter === "todo" ? "New homework from your teacher will show up here." : undefined}
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {shown.map((h) => (
            <li key={h.id}>
              <Link href={`/student/homework/${h.id}`}>
                <Card className={cn("flex items-center gap-3 p-4 transition hover:shadow-md", h.state === "overdue" && "border-rose-200")}>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-slate-900">{h.title}</p>
                      <HomeworkStateBadge state={h.state} late={h.late} />
                    </div>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>{h.subject}</span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="size-3.5" /> Due {formatDateInTz(h.due_at, "EEE d MMM, h:mm a", APP_TIMEZONE)}
                      </span>
                      {h.attachment_path && (
                        <span className="inline-flex items-center gap-1">
                          <Paperclip className="size-3.5" /> File
                        </span>
                      )}
                      {h.submission?.score != null && (
                        <span className="font-semibold text-slate-700">
                          Score {formatMarks(h.submission.score)}
                          {h.max_score ? `/${formatMarks(h.max_score)}` : ""}
                        </span>
                      )}
                    </p>
                    {h.submission?.teacher_comment && (
                      <p className="flex items-start gap-1.5 text-sm text-slate-700">
                        <MessageSquareText className="mt-0.5 size-4 shrink-0 text-brand" />
                        <span className="line-clamp-2">{h.submission.teacher_comment}</span>
                      </p>
                    )}
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-slate-300" />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
