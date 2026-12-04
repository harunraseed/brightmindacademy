import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenCheck, CalendarDays, ChevronRight, FolderOpen, Video } from "lucide-react";
import { TrendChart } from "@/components/charts/trend-chart";
import { StatRing } from "@/components/charts/simple-charts";
import { HomeworkStateBadge } from "@/components/shared/badges";
import { LogoMark } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_TIMEZONE } from "@/lib/constants";
import { getStudentHome } from "@/lib/data/portal";
import { formatDateInTz, formatTimeInTz } from "@/lib/dates";

export const metadata: Metadata = { title: "Home" };

function greeting() {
  const h = Number(formatDateInTz(new Date(), "H", APP_TIMEZONE));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
const tone = (v: number | null) => (v === null ? "slate" : v >= 75 ? "emerald" : v >= 50 ? "amber" : "rose");

export default async function StudentHome() {
  const { me, upcoming, homework, report, newWorksheets } = await getStudentHome();
  const todo = homework
    .filter((h) => h.state === "pending" || h.state === "overdue" || h.state === "needs_revision" || h.state === "rejected")
    .sort((a, b) => a.due_at.localeCompare(b.due_at));
  const next = upcoming[0];
  const now = new Date();
  const live = next && new Date(next.start_datetime).getTime() - now.getTime() < 15 * 60 * 1000;

  return (
    <div className="space-y-6">
      <section className="bm-brand-surface relative overflow-hidden rounded-2xl p-5 text-white sm:p-7">
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <LogoMark className="hidden size-16 ring-4 ring-white/15 sm:inline-block" />
            <div>
              <p className="text-sm text-blue-200">{formatDateInTz(now, "EEEE, d MMMM", APP_TIMEZONE)}</p>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {greeting()}, {me.full_name.split(" ")[0]}!
              </h1>
              <p className="mt-1 text-sm text-blue-100">
                Grade {me.grade} · {me.board} · {me.subjects.join(", ")}
              </p>
            </div>
          </div>
          {next && (
            <div className="rounded-xl bg-white/10 p-4 backdrop-blur sm:min-w-64">
              <p className="text-xs tracking-wide text-blue-200 uppercase">{live ? "Class starting now" : "Next class"}</p>
              <p className="mt-1 font-semibold">{next.subject}</p>
              <p className="text-sm text-blue-100">
                {formatDateInTz(next.start_datetime, "EEE d MMM", me.timezone)} · {formatTimeInTz(next.start_datetime, me.timezone)}
              </p>
              {next.gmeet_link && (
                <Button asChild variant={live ? "meet" : "brand"} size="sm" className="mt-3 w-full">
                  <a href={next.gmeet_link} target="_blank" rel="noopener noreferrer">
                    <Video /> Join Google Meet
                  </a>
                </Button>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="This month">
        <Card className="p-4">
          <StatRing value={report.attendance.percent} label="Attendance" hint="This month" tone={tone(report.attendance.percent)} size={76} />
        </Card>
        <Card className="p-4">
          <StatRing value={report.tests.averagePercent} label="Test average" hint="This month" tone={tone(report.tests.averagePercent)} size={76} />
        </Card>
        <Link href="/student/homework">
          <Card className="flex h-full items-center gap-3 p-4 transition hover:shadow-md">
            <span className="grid size-[76px] shrink-0 place-items-center rounded-full bg-amber-50 text-2xl font-semibold text-amber-700 tabular-nums">{todo.length}</span>
            <div>
              <p className="text-sm font-medium text-slate-900">Homework to do</p>
              <p className="text-xs text-muted-foreground">{todo.filter((h) => h.state === "overdue").length} overdue</p>
            </div>
          </Card>
        </Link>
        <Link href="/student/worksheets">
          <Card className="flex h-full items-center gap-3 p-4 transition hover:shadow-md">
            <span className="grid size-[76px] shrink-0 place-items-center rounded-full bg-blue-50 text-2xl font-semibold text-blue-700 tabular-nums">{newWorksheets}</span>
            <div>
              <p className="text-sm font-medium text-slate-900">New worksheets</p>
              <p className="text-xs text-muted-foreground">Last 2 weeks</p>
            </div>
          </Card>
        </Link>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <BookOpenCheck className="size-4 text-slate-400" /> Homework to do
            </CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/student/homework">
                All <ChevronRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {todo.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">All done. Nice work! 🎉</p>}
            {todo.slice(0, 5).map((h) => (
              <Link key={h.id} href={`/student/homework/${h.id}`} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition hover:bg-slate-50">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{h.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {h.subject} · due {formatDateInTz(h.due_at, "EEE d MMM, h:mm a", APP_TIMEZONE)}
                  </p>
                </div>
                <HomeworkStateBadge state={h.state} />
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="size-4 text-slate-400" /> Upcoming classes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {upcoming.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No classes in the next 2 weeks.</p>}
            {upcoming.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
                <div>
                  <p className="text-sm font-medium text-slate-900">{c.subject}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateInTz(c.start_datetime, "EEE d MMM", me.timezone)} · {formatTimeInTz(c.start_datetime, me.timezone)}
                  </p>
                </div>
                {c.gmeet_link && (
                  <Button asChild size="icon-sm" variant="meet" title="Join Meet">
                    <a href={c.gmeet_link} target="_blank" rel="noopener noreferrer">
                      <Video />
                      <span className="sr-only">Join Meet</span>
                    </a>
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>My test scores</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link href="/student/results">
              Results <ChevronRight />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          <TrendChart data={report.trend} height={200} />
        </CardContent>
      </Card>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <FolderOpen className="size-3.5" /> Weekly and monthly reports are in{" "}
        <Link href="/student/reports" className="font-medium text-primary hover:underline">
          Reports
        </Link>
      </p>
    </div>
  );
}
