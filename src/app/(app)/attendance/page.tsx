import type { Metadata } from "next";
import Link from "next/link";
import { addDays, format, parse } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AddClassButton, AttendanceBoard } from "@/components/attendance/attendance-board";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAttendanceDay, getUnmarkedClasses } from "@/lib/data/academics";
import { getActiveStudentsLite } from "@/lib/data/queries";
import { todayISODate } from "@/lib/dates";

export const metadata: Metadata = { title: "Attendance" };

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { date: raw } = await searchParams;
  const today = todayISODate();
  const date = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : today;
  const d = parse(date, "yyyy-MM-dd", new Date());
  const prev = format(addDays(d, -1), "yyyy-MM-dd");
  const next = format(addDays(d, 1), "yyyy-MM-dd");
  const [sessions, unmarked, students] = await Promise.all([getAttendanceDay(date), getUnmarkedClasses(), getActiveStudentsLite()]);
  const olderUnmarked = unmarked.filter((s) => !sessions.some((x) => x.id === s.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description="Mark each class Present, Late, Absent or Excused. Cancel a class (counted or not), and add extra or compensation classes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <form className="flex items-center gap-1" action="/attendance">
              <Button asChild variant="outline" size="icon-sm" aria-label="Previous day">
                <Link href={`/attendance?date=${prev}`}>
                  <ChevronLeft />
                </Link>
              </Button>
              <Input type="date" name="date" defaultValue={date} className="w-40" aria-label="Date" />
              <Button type="submit" variant="outline" size="sm">
                Go
              </Button>
              <Button asChild variant="outline" size="icon-sm" aria-label="Next day">
                <Link href={`/attendance?date=${next}`}>
                  <ChevronRight />
                </Link>
              </Button>
              {date !== today && (
                <Button asChild variant="ghost" size="sm">
                  <Link href="/attendance">Today</Link>
                </Button>
              )}
            </form>
            <AddClassButton students={students} />
          </div>
        }
      />
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-700">{format(d, "EEEE, d MMMM yyyy")}</h2>
        <AttendanceBoard key={date} sessions={sessions} students={students} emptyText="No classes on this day" />
      </section>
      {olderUnmarked.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-700">Still to mark (last 14 days)</h2>
          <AttendanceBoard key={`unmarked-${date}`} sessions={olderUnmarked} students={students} showDate emptyText="All caught up" />
        </section>
      )}
    </div>
  );
}
