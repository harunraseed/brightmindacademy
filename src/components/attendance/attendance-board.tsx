"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarX2, CheckCheck, Loader2, Video } from "lucide-react";
import { AddExtraClassDialog, type ExtraClassPrefill } from "@/components/calendar/add-extra-class-dialog";
import { CancelClassDialog } from "@/components/calendar/cancel-class-dialog";
import { toast } from "sonner";
import { GradeBadge, SessionStatusBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { StudentAvatar } from "@/components/shared/student-avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { markAllPresent } from "@/lib/actions/attendance";
import { ATTENDANCE_STYLES } from "@/lib/constants";
import { formatDateInTz, formatTimeInTz } from "@/lib/dates";
import type { Attendance, SessionWithStudent, StudentLite } from "@/lib/types";
import { AttendanceButtons } from "./attendance-buttons";

export function AttendanceBoard({
  sessions,
  students,
  showDate = false,
  emptyText,
}: {
  sessions: SessionWithStudent[];
  students: StudentLite[];
  showDate?: boolean;
  emptyText: string;
}) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState<SessionWithStudent | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [prefill, setPrefill] = useState<ExtraClassPrefill | undefined>();
  const [values, setValues] = useState<Record<string, Attendance | null>>(() =>
    Object.fromEntries(sessions.map((s) => [s.id, s.attendance ?? null])),
  );
  const [pending, start] = useTransition();
  const live = sessions.filter((s) => s.status !== "cancelled");

  function compensate(s: SessionWithStudent) {
    setPrefill({
      kind: "compensation",
      compensates_session_id: s.id,
      student_id: s.student_id,
      subject: s.subject ?? undefined,
      duration_minutes: Math.round((new Date(s.end_datetime).getTime() - new Date(s.start_datetime).getTime()) / 60000),
    });
    setAddOpen(true);
  }
  const unmarked = live.filter((s) => !values[s.id]);
  const counts = (Object.keys(ATTENDANCE_STYLES) as Attendance[]).map((a) => ({ a, n: live.filter((s) => values[s.id] === a).length }));

  function allPresent() {
    start(async () => {
      const ids = unmarked.map((s) => s.id);
      const res = await markAllPresent(ids);
      if (!res.ok) return void toast.error(res.error);
      setValues((v) => ({ ...v, ...Object.fromEntries(ids.map((id) => [id, "present" as const])) }));
      toast.success(`${res.data?.count ?? ids.length} marked present`);
    });
  }

  if (!sessions.length) {
    return (
      <Card>
        <EmptyState illustration="relax" title={emptyText} compact />
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-wrap gap-3 text-sm">
          {counts.map(({ a, n }) => (
            <span key={a} className="inline-flex items-center gap-1.5 text-slate-600">
              <span className={`size-2 rounded-full ${ATTENDANCE_STYLES[a].dot}`} />
              {ATTENDANCE_STYLES[a].label} <span className="font-semibold text-slate-900 tabular-nums">{n}</span>
            </span>
          ))}
          <span className="text-slate-500">
            Not marked <span className="font-semibold text-slate-900 tabular-nums">{unmarked.length}</span>
          </span>
        </div>
        <Button size="sm" variant="outline" onClick={allPresent} disabled={pending || unmarked.length === 0}>
          {pending ? <Loader2 className="animate-spin" /> : <CheckCheck />}
          Mark the rest present
        </Button>
      </div>
      <ul className="divide-y">
        {sessions.map((s) => (
          <li key={s.id} className="flex flex-col gap-3 px-4 py-3 sm:px-5 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              {s.student && <StudentAvatar name={s.student.full_name} grade={s.student.grade} />}
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900">{s.student?.full_name ?? "Student"}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  {s.student && <GradeBadge grade={s.student.grade} />}
                  <span>
                    {showDate && `${formatDateInTz(s.start_datetime, "EEE d MMM")} · `}
                    {formatTimeInTz(s.start_datetime)} - {formatTimeInTz(s.end_datetime)} · {s.subject}
                  </span>
                  {s.status !== "scheduled" && <SessionStatusBadge status={s.status} />}
                  {s.compensates_session_id ? <span className="font-medium text-violet-700">Compensation</span> : s.is_extra ? <span>Extra</span> : null}
                  {s.status === "cancelled" && (
                    <span className={s.cancellation === "absent" ? "text-rose-700" : "text-slate-500"}>
                      {s.cancellation === "absent" ? "Counted as absent" : "Not counted"}
                      {s.cancel_reason ? ` · ${s.cancel_reason}` : ""}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {s.gmeet_link && new Date(s.end_datetime) > new Date() && s.status !== "cancelled" && (
                <Button asChild size="icon-sm" variant="meet" title="Join Meet">
                  <a href={s.gmeet_link} target="_blank" rel="noopener noreferrer">
                    <Video />
                    <span className="sr-only">Join Meet</span>
                  </a>
                </Button>
              )}
              {s.status === "cancelled" ? (
                <>
                  <Button size="sm" variant="outline" onClick={() => setCancelling(s)}>
                    Change
                  </Button>
                  {s.cancellation !== "absent" && (
                    <Button size="sm" variant="brand" onClick={() => compensate(s)}>
                      Compensate
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <AttendanceButtons
                    key={`${s.id}-${values[s.id] ?? "none"}`}
                    sessionId={s.id}
                    value={values[s.id]}
                    onChange={(v) => setValues((cur) => ({ ...cur, [s.id]: v }))}
                  />
                  {s.status !== "completed" && (
                    <Button size="icon-sm" variant="ghost" title="Cancel class" aria-label="Cancel class" onClick={() => setCancelling(s)}>
                      <CalendarX2 className="text-rose-600" />
                    </Button>
                  )}
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {cancelling && (
        <CancelClassDialog
          key={cancelling.id}
          session={cancelling}
          studentName={cancelling.student?.full_name ?? "Student"}
          open={!!cancelling}
          onOpenChange={(o) => !o && setCancelling(null)}
          onAddCompensation={() => compensate(cancelling)}
          onCancelled={() => router.refresh()}
        />
      )}
      <AddExtraClassDialog open={addOpen} onOpenChange={setAddOpen} students={students} prefill={prefill} onCreated={() => router.refresh()} />
    </Card>
  );
}

/** "Add class" button for the Attendance page (extra or compensation). */
export function AddClassButton({ students }: { students: StudentLite[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="brand" size="sm" onClick={() => setOpen(true)}>
        Add class
      </Button>
      <AddExtraClassDialog open={open} onOpenChange={setOpen} students={students} onCreated={() => router.refresh()} />
    </>
  );
}
