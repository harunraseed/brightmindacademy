import { CalendarCheck2, ClipboardList, MessageSquareQuote, NotebookPen } from "lucide-react";
import { TrendChart } from "@/components/charts/trend-chart";
import { BarList, StatRing } from "@/components/charts/simple-charts";
import { AttendanceBadge, HomeworkStateBadge } from "@/components/shared/badges";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_TIMEZONE } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import { formatMarks } from "@/lib/format";
import type { StudentReport } from "@/lib/reports/build";
import { cn } from "@/lib/utils";

const BAND_STYLE: Record<string, string> = {
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  sky: "bg-sky-50 text-sky-700 ring-sky-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  rose: "bg-rose-50 text-rose-700 ring-rose-600/20",
  slate: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

const ringTone = (v: number | null) => (v === null ? "slate" : v >= 75 ? "emerald" : v >= 50 ? "amber" : "rose");

/** The on-screen version of a weekly / monthly report. Same numbers as the PDF. */
export function ReportView({ report, remarksSlot }: { report: StudentReport; remarksSlot?: React.ReactNode }) {
  const r = report;
  const unit = r.period.type;
  const attended = r.attendance.present + r.attendance.late;
  const counted = attended + r.attendance.absent;
  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="grid gap-5 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
          <div className="flex flex-col justify-center gap-1.5 sm:col-span-2 lg:col-span-1">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Overall this {unit}</p>
            <div className="flex items-center gap-2">
              <span className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {r.overall.percent === null ? "-" : `${Math.round(r.overall.percent)}%`}
              </span>
              <Badge className={BAND_STYLE[r.overall.tone]}>{r.overall.band}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">Tests 50% · attendance 30% · homework 20%</p>
          </div>
          <StatRing value={r.attendance.percent} label="Attendance" hint={`${attended} of ${counted} classes`} tone={ringTone(r.attendance.percent)} />
          <StatRing
            value={r.homework.completionPercent}
            label="Homework done"
            hint={`${r.homework.submitted} of ${r.homework.assigned} handed in`}
            tone={ringTone(r.homework.completionPercent)}
          />
          <StatRing
            value={r.tests.averagePercent}
            label="Test average"
            hint={`${r.tests.items.length} test${r.tests.items.length === 1 ? "" : "s"} this ${unit}`}
            tone={ringTone(r.tests.averagePercent)}
          />
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Performance trend</CardTitle>
            <CardDescription>Score in each of the last {Math.max(r.trend.length, 1)} tests</CardDescription>
          </CardHeader>
          <CardContent>
            <TrendChart data={r.trend} />
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Subject averages</CardTitle>
            <CardDescription>Last 6 months</CardDescription>
          </CardHeader>
          <CardContent>
            <BarList data={r.subjects.map((s) => ({ label: s.subject, value: s.percent, hint: `${s.count} tests` }))} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="size-4 text-slate-400" /> Tests this {unit}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {r.tests.items.length === 0 && <p className="text-sm text-muted-foreground">No tests this {unit}.</p>}
            {r.tests.items.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{t.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.subject} · {formatDateInTz(`${t.date}T12:00:00Z`, "d MMM", "UTC")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-900 tabular-nums">
                    {t.absent ? "Absent" : `${formatMarks(t.marks)} / ${formatMarks(t.max)}`}
                  </p>
                  {t.percent !== null && (
                    <p
                      className={cn(
                        "text-xs font-medium tabular-nums",
                        t.percent >= 70 ? "text-emerald-700" : t.percent >= 50 ? "text-amber-700" : "text-rose-700",
                      )}
                    >
                      {Math.round(t.percent)}%
                    </p>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <NotebookPen className="size-4 text-slate-400" /> Homework due this {unit}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {r.homework.items.length === 0 && <p className="text-sm text-muted-foreground">No homework was due this {unit}.</p>}
            {r.homework.items.map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{h.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {h.subject} · due {formatDateInTz(h.due_at, "d MMM", APP_TIMEZONE)}
                    {h.score !== null ? ` · ${formatMarks(h.score)}${h.max_score ? `/${formatMarks(h.max_score)}` : ""}` : ""}
                  </p>
                </div>
                <HomeworkStateBadge state={h.state} late={h.late} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarCheck2 className="size-4 text-slate-400" /> Classes and attendance
          </CardTitle>
          <CardDescription>
            {r.attendance.present} present · {r.attendance.late} late · {r.attendance.absent} absent
            {r.attendance.excused ? ` · ${r.attendance.excused} excused` : ""}
            {r.attendance.unmarked ? ` · ${r.attendance.unmarked} not marked` : ""}
            {r.attendance.compensation ? ` · ${r.attendance.compensation} compensation` : ""}
            {r.attendance.cancelledByTeacher ? ` · ${r.attendance.cancelledByTeacher} cancelled by teacher (not counted)` : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {r.classes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No classes this {unit} yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground uppercase">
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Subject</th>
                    <th className="py-2 pr-3 font-medium">Topic covered</th>
                    <th className="py-2 font-medium">Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {r.classes.map((c) => (
                    <tr key={`${c.start}-${c.subject}`} className="border-b last:border-0">
                      <td className="py-2 pr-3 whitespace-nowrap text-slate-700">{formatDateInTz(c.start, "EEE d MMM", APP_TIMEZONE)}</td>
                      <td className="py-2 pr-3 text-slate-700">
                        {c.subject ?? "-"}
                        {c.kind !== "regular" && (
                          <span className="ml-1.5 text-xs text-muted-foreground">({c.kind === "compensation" ? "compensation" : "extra"})</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-slate-600">{c.topic ?? "-"}</td>
                      <td className="py-2">
                        <AttendanceBadge value={c.attendance} />
                        {c.missed && <span className="ml-1.5 text-xs text-muted-foreground">(class missed)</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {remarksSlot ?? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquareQuote className="size-4 text-slate-400" /> Teacher&apos;s remarks
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {r.remarks && (r.remarks.summary || r.remarks.strengths || r.remarks.improvements) ? (
              <>
                {r.remarks.summary && <Remark label="Summary" text={r.remarks.summary} />}
                {r.remarks.strengths && <Remark label="Strengths" text={r.remarks.strengths} />}
                {r.remarks.improvements && <Remark label="To work on" text={r.remarks.improvements} />}
              </>
            ) : (
              <p className="text-muted-foreground">No remarks yet for this {unit}.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Remark({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-lg border-l-4 border-brand bg-slate-50 px-3 py-2">
      <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="whitespace-pre-line text-slate-800">{text}</p>
    </div>
  );
}
