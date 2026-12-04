import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, MessageSquareQuote } from "lucide-react";
import { PeriodPicker } from "@/components/reports/period-picker";
import { GradeBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StudentAvatar } from "@/components/shared/student-avatar";
import { Card } from "@/components/ui/card";
import { getReportsOverview } from "@/lib/data/academics";
import { makePeriod } from "@/lib/periods";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Reports" };

function Pct({ v }: { v: number | null }) {
  if (v === null) return <span className="text-slate-400">-</span>;
  return (
    <span className={cn("font-semibold tabular-nums", v >= 75 ? "text-emerald-700" : v >= 50 ? "text-amber-700" : "text-rose-700")}>
      {Math.round(v)}%
    </span>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ period?: string; start?: string }> }) {
  const sp = await searchParams;
  const period = makePeriod(sp.period === "week" ? "week" : "month", sp.start);
  const rows = await getReportsOverview(period);
  const q = `period=${period.type}&start=${period.start}`;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        description="Weekly and monthly progress for every student. Open a student to add remarks, download the PDF or share it with parents."
        actions={<PeriodPicker period={period} basePath="/reports" />}
      />
      {rows.length === 0 ? (
        <Card>
          <EmptyState illustration="students" title="No active students" description="Add students to see their reports here." />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-slate-50/80 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-3 py-3">Attendance</th>
                  <th className="px-3 py-3">Homework</th>
                  <th className="px-3 py-3">Test average</th>
                  <th className="px-3 py-3">Remarks</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => (
                  <tr key={r.student.id} className="transition hover:bg-slate-50/60">
                    <td className="px-5 py-3">
                      <Link href={`/reports/${r.student.id}?${q}`} className="flex items-center gap-3">
                        <StudentAvatar name={r.student.full_name} grade={r.student.grade} />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">{r.student.full_name}</p>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <GradeBadge grade={r.student.grade} />
                            <span className="text-xs text-slate-500">{r.student.board}</span>
                          </div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <Pct v={r.attendance} />
                      <span className="ml-1.5 text-xs text-muted-foreground">{r.classes} classes</span>
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {r.homeworkDue ? (
                        <>
                          <span className="font-semibold text-slate-900">
                            {r.homeworkDone}/{r.homeworkDue}
                          </span>
                          <span className="ml-1.5 text-xs text-muted-foreground">done</span>
                        </>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <Pct v={r.testAverage} />
                      {r.tests > 0 && <span className="ml-1.5 text-xs text-muted-foreground">{r.tests} tests</span>}
                    </td>
                    <td className="px-3 py-3">
                      {r.hasRemarks ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                          <MessageSquareQuote className="size-3.5" /> Added
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Not yet</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link href={`/reports/${r.student.id}?${q}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                        Open <ChevronRight className="size-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
