import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { StatRing } from "@/components/charts/simple-charts";
import { AttendanceBadge, SessionStatusBadge } from "@/components/shared/badges";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ATTENDANCE_STYLES } from "@/lib/constants";
import { formatDateInTz, formatTimeInTz } from "@/lib/dates";
import { getMe, getMyClasses } from "@/lib/data/portal";
import { isFuturePeriod, makePeriod, shiftPeriod } from "@/lib/periods";
import type { Attendance } from "@/lib/types";

export const metadata: Metadata = { title: "Attendance" };

export default async function StudentAttendancePage({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  const { start } = await searchParams;
  const period = makePeriod("month", start);
  const [{ me }, classes] = await Promise.all([getMe(), getMyClasses(period.startISO, period.endISO)]);
  const now = new Date();
  // Classes the teacher cancelled are not counted. Cancelled classes marked "count as absent" are.
  const past = classes.filter((c) => (c.status !== "cancelled" || c.cancellation === "absent") && new Date(c.start_datetime) <= now);
  const count = (a: Attendance) => past.filter((c) => c.attendance === a).length;
  const marked = count("present") + count("late") + count("absent");
  const pct = marked ? Math.round(((count("present") + count("late")) / marked) * 1000) / 10 : null;
  const prev = shiftPeriod(period, -1);
  const next = shiftPeriod(period, 1);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance"
        description="Your classes and attendance, marked by your teacher."
        actions={
          <div className="flex items-center gap-1">
            <Button asChild variant="outline" size="icon-sm" aria-label="Previous month">
              <Link href={`/student/attendance?start=${prev.start}`}>
                <ChevronLeft />
              </Link>
            </Button>
            <span className="min-w-32 text-center text-sm font-medium">{period.label}</span>
            {isFuturePeriod(next) ? (
              <Button variant="outline" size="icon-sm" disabled aria-label="Next month">
                <ChevronRight />
              </Button>
            ) : (
              <Button asChild variant="outline" size="icon-sm" aria-label="Next month">
                <Link href={`/student/attendance?start=${next.start}`}>
                  <ChevronRight />
                </Link>
              </Button>
            )}
          </div>
        }
      />
      <Card>
        <CardContent className="flex flex-col gap-5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <StatRing value={pct} label="Attendance this month" hint={`${count("present") + count("late")} of ${marked} classes attended`} tone={pct === null ? "slate" : pct >= 75 ? "emerald" : pct >= 50 ? "amber" : "rose"} />
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(Object.keys(ATTENDANCE_STYLES) as Attendance[]).map((a) => (
              <div key={a} className="rounded-lg border px-3 py-2 text-center">
                <dt className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <span className={`size-2 rounded-full ${ATTENDANCE_STYLES[a].dot}`} /> {ATTENDANCE_STYLES[a].label}
                </dt>
                <dd className="text-lg font-semibold text-slate-900 tabular-nums">{count(a)}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <Card className="overflow-hidden">
        {classes.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">No classes this month.</p>
        ) : (
          <ul className="divide-y">
            {classes.map((c) => {
              const upcoming = new Date(c.start_datetime) > now;
              return (
                <li key={c.id} className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      {formatDateInTz(c.start_datetime, "EEE, d MMM", me.timezone)} · {formatTimeInTz(c.start_datetime, me.timezone)}
                      <span className="ml-2 font-normal text-muted-foreground">
                        {c.subject}
                        {c.compensates_session_id ? " · compensation class" : c.is_extra ? " · extra class" : ""}
                      </span>
                    </p>
                    {c.topic_covered && <p className="text-xs text-muted-foreground">Topic: {c.topic_covered}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {c.status === "cancelled" ? (
                      c.cancellation === "absent" ? (
                        <>
                          <AttendanceBadge value="absent" />
                          <span className="text-xs text-muted-foreground">class missed</span>
                        </>
                      ) : (
                        <>
                          <SessionStatusBadge status="cancelled" />
                          <span className="text-xs text-muted-foreground">by teacher · not counted</span>
                        </>
                      )
                    ) : upcoming ? (
                      <span className="text-xs text-muted-foreground">Upcoming</span>
                    ) : (
                      <AttendanceBadge value={c.attendance} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
