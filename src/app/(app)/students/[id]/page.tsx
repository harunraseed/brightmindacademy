import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, Mail, MapPin, Phone, Video } from "lucide-react";
import { AttendanceButtons } from "@/components/attendance/attendance-buttons";
import { PeriodPicker } from "@/components/reports/period-picker";
import { RemarksEditor } from "@/components/reports/remarks-editor";
import { ReportActions } from "@/components/reports/report-actions";
import { ReportView } from "@/components/reports/report-view";
import { GradeBadge, SessionStatusBadge, StudentStatusBadge } from "@/components/shared/badges";
import { StudentAvatar } from "@/components/shared/student-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StudentLoginCard } from "@/components/users/student-login-card";
import { summarizeSchedules } from "@/components/students/schedule-summary";
import { requireStaff } from "@/lib/auth";
import { APP_TIMEZONE } from "@/lib/constants";
import { getStudentOverview } from "@/lib/data/academics";
import { formatDateInTz, formatTimeInTz } from "@/lib/dates";
import { suggestedPassword } from "@/lib/default-password";
import { isEmailConfigured } from "@/lib/email/mailer";
import { makePeriod } from "@/lib/periods";
import type { Attendance, SessionStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Student" };

export default async function StudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ period?: string; start?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { profile } = await requireStaff();
  const period = makePeriod(sp.period === "week" ? "week" : "month", sp.start);
  const data = await getStudentOverview(id, period);
  if (!data) notFound();
  const { student: s, report, login, recentClasses } = data;
  const isAdmin = profile.role === "admin";
  const schedule = summarizeSchedules(s.schedules.filter((x) => x.is_active), s.timezone);

  return (
    <div className="space-y-5">
      <Link href="/students" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-slate-900">
        <ArrowLeft className="size-4" /> Students
      </Link>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <StudentAvatar name={s.full_name} grade={s.grade} className="size-14 text-base" />
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{s.full_name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <GradeBadge grade={s.grade} />
              <span>{s.board}</span>
              <span>·</span>
              <span>{s.subjects.join(", ")}</span>
              {s.status !== "active" && <StudentStatusBadge status={s.status} />}
            </div>
          </div>
        </div>
        {s.gmeet_link && (
          <Button asChild variant="meet">
            <a href={s.gmeet_link} target="_blank" rel="noopener noreferrer">
              <Video /> Open Meet
            </a>
          </Button>
        )}
      </div>

      <Tabs defaultValue="progress" className="space-y-5">
        <TabsList>
          <TabsTrigger value="progress">Progress report</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="profile">Profile &amp; login</TabsTrigger>
        </TabsList>

        <TabsContent value="progress" className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <PeriodPicker period={period} basePath={`/students/${id}`} />
            <ReportActions
              studentId={id}
              studentName={s.full_name}
              type={period.type}
              start={period.start}
              viewer="staff"
              parentEmail={s.parent_email}
              studentEmail={s.student_email}
              emailEnabled={isEmailConfigured()}
            />
          </div>
          <ReportView
            report={report}
            remarksSlot={<RemarksEditor key={`${period.type}-${period.start}`} studentId={id} type={period.type} start={period.start} initial={report.remarks} />}
          />
        </TabsContent>

        <TabsContent value="attendance">
          <Card>
            <CardHeader>
              <CardTitle>Recent classes</CardTitle>
              <p className="text-sm text-muted-foreground">Tap P (present), L (late), A (absent) or E (excused). Tap again to clear.</p>
            </CardHeader>
            <CardContent>
              {recentClasses.length === 0 ? (
                <p className="text-sm text-muted-foreground">No classes yet.</p>
              ) : (
                <ul className="divide-y">
                  {recentClasses.map((c) => (
                    <li key={c.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">
                          {formatDateInTz(c.start_datetime, "EEE, d MMM", APP_TIMEZONE)} · {formatTimeInTz(c.start_datetime)}
                          <span className="ml-2 font-normal text-muted-foreground">
                            {c.subject}
                            {c.compensates_session_id ? " · compensation" : c.is_extra ? " · extra" : ""}
                          </span>
                        </p>
                        {c.topic_covered && <p className="truncate text-xs text-muted-foreground">{c.topic_covered}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <SessionStatusBadge status={c.status as SessionStatus} />
                        {c.status === "cancelled" ? (
                          <span className={c.cancellation === "absent" ? "text-xs text-rose-700" : "text-xs text-muted-foreground"}>
                            {c.cancellation === "absent" ? "Counted as absent" : "Not counted"}
                            {c.cancel_reason ? ` · ${c.cancel_reason}` : ""}
                          </span>
                        ) : (
                          <AttendanceButtons sessionId={c.id} value={c.attendance as Attendance | null} compact />
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profile" className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Contact &amp; timetable</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
              <Info icon={Phone} label="Student phone" value={s.student_phone} />
              <Info icon={Phone} label="Parent phone" value={s.parent_phone} />
              <Info icon={Mail} label="Student email" value={s.student_email} />
              <Info icon={Mail} label="Parent email" value={s.parent_email} />
              <Info icon={MapPin} label="Location" value={s.city_location} />
              <div className="flex gap-3 sm:col-span-2">
                <CalendarClock className="mt-0.5 size-4 shrink-0 text-slate-400" />
                <div>
                  <p className="text-xs text-muted-foreground">Weekly classes</p>
                  {schedule.ours.length ? (
                    <ul className="text-slate-800">
                      {schedule.ours.map((line) => (
                        <li key={line}>
                          {line} <span className="text-muted-foreground">({schedule.ourLabel})</span>
                        </li>
                      ))}
                      {schedule.theirs.map((line) => (
                        <li key={`t-${line}`} className="text-muted-foreground">
                          {line} ({schedule.theirLabel})
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-slate-800">No weekly classes</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
          <StudentLoginCard
            student={{ id: s.id, full_name: s.full_name, grade: s.grade, board: s.board, student_email: s.student_email }}
            login={login}
            isAdmin={isAdmin}
            defaultPassword={suggestedPassword()}
            emailEnabled={isEmailConfigured()}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Info({ icon: Icon, label, value }: { icon: typeof Phone; label: string; value: string | null }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-slate-400" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-slate-800">{value || "-"}</p>
      </div>
    </div>
  );
}
