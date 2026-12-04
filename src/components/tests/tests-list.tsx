"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { GradeBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateInTz } from "@/lib/dates";
import { formatMarks } from "@/lib/format";
import type { TestRow } from "@/lib/data/academics";
import { cn } from "@/lib/utils";
import type { PickerStudent } from "@/components/shared/student-picker";
import { TestFormDialog } from "./test-form-dialog";

export function TestsList({ tests, roster }: { tests: TestRow[]; roster: PickerStudent[] }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = tests.filter((t) => !q || [t.title, t.subject, t.grade, t.board ?? ""].some((v) => v.toLowerCase().includes(q)));

  return (
    <div className="space-y-4">
      <div className="flex gap-2 sm:justify-between">
        <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tests…" className="sm:w-72" aria-label="Search tests" />
        <Button
          variant="brand"
          onClick={() => {
            setKey((k) => k + 1);
            setOpen(true);
          }}
        >
          <Plus /> New test
        </Button>
      </div>
      {shown.length === 0 ? (
        <Card>
          <EmptyState illustration="calendar" title={tests.length ? "No matching tests" : "No tests yet"} description="Create a test, enter marks, and students see their results and charts instantly." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y">
            {shown.map((t) => (
              <li key={t.id}>
                <Link href={`/tests/${t.id}`} className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-slate-50 sm:px-5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{t.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <GradeBadge grade={t.grade} />
                      <span>{t.board ?? "All boards"} · {t.subject} · {formatDateInTz(`${t.test_date}T12:00:00Z`, "d MMM yyyy", "UTC")} · out of {formatMarks(t.max_marks)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className={cn("text-sm font-semibold tabular-nums", t.average === null ? "text-slate-400" : t.average >= 70 ? "text-emerald-700" : t.average >= 50 ? "text-amber-700" : "text-rose-700")}>
                        {t.average === null ? "No marks" : `${Math.round(t.average)}% avg`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t.entered}
                        {t.student_ids ? ` of ${t.student_ids.length}` : ""} entered
                      </p>
                    </div>
                    <ChevronRight className="size-4 text-slate-400" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <TestFormDialog key={key} open={open} onOpenChange={setOpen} roster={roster} />
    </div>
  );
}
