"use client";

import { useState, useTransition } from "react";
import {
  CalendarClock,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { AttendanceButtons } from "@/components/attendance/attendance-buttons";
import { GradeBadge } from "@/components/shared/badges";
import { StudentAvatar } from "@/components/shared/student-avatar";
import { deleteSession, updateSessionStatus, updateSessionTopic } from "@/lib/actions/sessions";
import { APP_TIMEZONE, SESSION_STATUSES, SESSION_STATUS_STYLES } from "@/lib/constants";
import { formatDateInTz, formatTimeInTz } from "@/lib/dates";
import type { SessionStatus, SessionWithStudent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CancelClassDialog } from "./cancel-class-dialog";
import { MeetLinkPanel } from "./meet-link-panel";
import { ShareClassPanel } from "./share-class-panel";

const statusTone: Record<SessionStatus, string> = {
  scheduled: "data-[active=true]:bg-slate-900 data-[active=true]:text-white",
  completed: "data-[active=true]:bg-emerald-600 data-[active=true]:text-white",
  cancelled: "data-[active=true]:bg-rose-600 data-[active=true]:text-white",
  rescheduled: "data-[active=true]:bg-amber-500 data-[active=true]:text-white",
};

export function SessionDrawer({
  session,
  open,
  onOpenChange,
  onChanged,
  emailEnabled,
  onAddCompensation,
}: {
  emailEnabled: boolean;
  session: SessionWithStudent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: (patch?: Partial<SessionWithStudent>) => void;
  onAddCompensation?: (session: SessionWithStudent) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {session && (
        <SheetContent aria-describedby={undefined}>
          <DrawerBody
            key={session.id}
            session={session}
            onOpenChange={onOpenChange}
            onChanged={onChanged}
            emailEnabled={emailEnabled}
            onAddCompensation={onAddCompensation}
          />
        </SheetContent>
      )}
    </Sheet>
  );
}

function DrawerBody({
  session,
  onOpenChange,
  onChanged,
  emailEnabled,
  onAddCompensation,
}: {
  emailEnabled: boolean;
  onAddCompensation?: (session: SessionWithStudent) => void;
  session: SessionWithStudent;
  onOpenChange: (open: boolean) => void;
  onChanged: (patch?: Partial<SessionWithStudent>) => void;
}) {
  const [status, setStatus] = useState<SessionStatus>(session.status);
  const [topic, setTopic] = useState(session.topic_covered ?? "");
  const [savingStatus, startStatus] = useTransition();
  const [savingTopic, startTopic] = useTransition();
  const [deleting, startDelete] = useTransition();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancellation, setCancellation] = useState(session.cancellation ?? null);
  const [cancelReason, setCancelReason] = useState(session.cancel_reason ?? null);

  const student = session.student;
  const [meetLink, setMeetLink] = useState<string | null>(session.gmeet_link || student?.gmeet_link || null);
  const topicDirty = (session.topic_covered ?? "") !== topic;
  const showStudentTime = student && student.timezone && student.timezone !== APP_TIMEZONE;

  function changeStatus(next: SessionStatus) {
    if (next === "cancelled") return setCancelOpen(true);
    if (next === status) return;
    const previous = status;
    setStatus(next);
    startStatus(async () => {
      const res = await updateSessionStatus(session.id, next);
      if (res.ok) {
        toast.success(`Marked as ${SESSION_STATUS_STYLES[next].label.toLowerCase()}`);
        if (previous === "cancelled") {
          setCancellation(null);
          setCancelReason(null);
        }
        onChanged({ status: next, ...(previous === "cancelled" ? { cancellation: null, cancel_reason: null } : {}) });
      } else {
        setStatus(previous);
        toast.error(res.error);
      }
    });
  }

  function saveTopic() {
    startTopic(async () => {
      const res = await updateSessionTopic(session.id, topic);
      if (res.ok) {
        toast.success("Notes saved");
        onChanged({ topic_covered: topic.trim() || null });
      } else toast.error(res.error);
    });
  }

  function remove() {
    startDelete(async () => {
      const res = await deleteSession(session.id);
      if (res.ok) {
        toast.success("Class deleted");
        onOpenChange(false);
        onChanged();
      } else toast.error(res.error);
    });
  }

  return (
    <>
        <SheetHeader>
          <div className="flex items-center gap-3">
            {student && <StudentAvatar name={student.full_name} grade={student.grade} className="size-11 text-sm" />}
            <div className="min-w-0">
              <SheetTitle className="truncate">{student?.full_name ?? "Class"}</SheetTitle>
              <SheetDescription className="truncate">
                {session.subject ?? session.title}
                {session.compensates_session_id ? " · Compensation class" : session.is_extra ? " · Extra class" : ""}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* When */}
          <div className="rounded-xl border bg-slate-50/70 p-4">
            <div className="flex items-start gap-3">
              <CalendarClock className="mt-0.5 size-5 text-indigo-500" />
              <div>
                <p className="font-medium text-slate-900">{formatDateInTz(session.start_datetime, "EEEE, d MMMM")}</p>
                <p className="text-sm text-slate-600 tabular-nums">
                  {formatTimeInTz(session.start_datetime)} – {formatTimeInTz(session.end_datetime)}
                </p>
                {showStudentTime && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Student&apos;s time: {formatTimeInTz(session.start_datetime, student.timezone)} (
                    {student.timezone.split("/").pop()?.replace("_", " ")})
                  </p>
                )}
              </div>
            </div>
            <div className="mt-4">
              <MeetLinkPanel
                sessionId={session.id}
                link={meetLink}
                studentName={student?.full_name ?? "this student"}
                onSaved={(link) => {
                  setMeetLink(link);
                  onChanged({ gmeet_link: link });
                }}
              />
            </div>
          </div>

          {/* Status */}
          <div className="space-y-2">
            <Label className="flex items-center justify-between">
              Session status
              {savingStatus && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
            </Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Session status">
              {SESSION_STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={status === s}
                  data-active={status === s}
                  disabled={savingStatus}
                  onClick={() => changeStatus(s)}
                  className={cn(
                    "h-10 rounded-lg border px-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 sm:h-9",
                    "data-[active=true]:border-transparent data-[active=true]:shadow-sm",
                    statusTone[s],
                  )}
                >
                  {SESSION_STATUS_STYLES[s].label}
                </button>
              ))}
            </div>
          </div>

          {status === "cancelled" && (
            <div className={cn("space-y-2 rounded-xl border p-3 text-sm", cancellation === "absent" ? "border-rose-200 bg-rose-50" : "border-slate-200 bg-slate-50")}>
              <p className="font-medium text-slate-900">
                {cancellation === "absent" ? "Cancelled · counted as absent" : "Cancelled · not counted in reports"}
              </p>
              {cancelReason && <p className="text-slate-600">Reason: {cancelReason}</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setCancelOpen(true)}>
                  Change
                </Button>
                {cancellation !== "absent" && onAddCompensation && (
                  <Button size="sm" variant="brand" onClick={() => onAddCompensation(session)}>
                    Add compensation class
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Attendance */}
          <div className="space-y-2">
            <Label>Attendance</Label>
            <AttendanceButtons
              sessionId={session.id}
              value={session.attendance ?? null}
              disabled={status === "cancelled"}
              onChange={(v) => {
                const completes = (v === "present" || v === "late") && (status === "scheduled" || status === "rescheduled");
                if (completes) setStatus("completed");
                onChanged({ attendance: v, ...(completes ? { status: "completed" as const } : {}) });
              }}
            />
          </div>

          {/* Topic covered */}
          <div className="space-y-2">
            <Label htmlFor="topic">Topic covered</Label>
            <Textarea
              id="topic"
              rows={4}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Quadratic equations: discriminant, nature of roots, Ex 4.3 Q1-8"
              maxLength={4000}
            />
            <div className="flex justify-end">
              <Button size="sm" onClick={saveTopic} disabled={!topicDirty || savingTopic}>
                {savingTopic ? <Loader2 className="animate-spin" /> : <Save />}
                Save notes
              </Button>
            </div>
          </div>

          {/* Share */}
          <div className="space-y-2">
            <Label>Share this class</Label>
            <ShareClassPanel session={{ ...session, status }} link={meetLink} emailEnabled={emailEnabled} />
          </div>

          {/* Student */}
          {student && (
            <div className="space-y-3">
              <p className="text-sm font-medium">Student</p>
              <div className="space-y-2.5 rounded-xl border p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <GradeBadge grade={student.grade} />
                  <span className="text-slate-500">{student.board}</span>
                  {student.subjects?.length > 0 && <span className="text-slate-500">· {student.subjects.join(", ")}</span>}
                </div>
                {student.city_location && (
                  <p className="flex items-center gap-2 text-slate-700">
                    <MapPin className="size-4 text-slate-400" /> {student.city_location}
                  </p>
                )}
                {student.timezone && (
                  <p className="flex items-center gap-2 text-slate-700">
                    <Globe className="size-4 text-slate-400" /> {student.timezone}
                  </p>
                )}
                {student.student_phone && (
                  <a href={`tel:${student.student_phone}`} className="flex items-center gap-2 text-slate-700 hover:text-indigo-600">
                    <Phone className="size-4 text-slate-400" /> Student: {student.student_phone}
                  </a>
                )}
                {student.parent_email && (
                  <a href={`mailto:${student.parent_email}`} className="flex items-center gap-2 text-slate-700 hover:text-indigo-600">
                    <Mail className="size-4 text-slate-400" /> Parent: {student.parent_email}
                  </a>
                )}
                {student.student_email && (
                  <a href={`mailto:${student.student_email}`} className="flex items-center gap-2 text-slate-700 hover:text-indigo-600">
                    <Mail className="size-4 text-slate-400" /> Student: {student.student_email}
                  </a>
                )}
                {student.parent_phone && (
                  <a href={`tel:${student.parent_phone}`} className="flex items-center gap-2 text-slate-700 hover:text-indigo-600">
                    <Phone className="size-4 text-slate-400" /> Parent: {student.parent_phone}
                  </a>
                )}
              </div>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Tip: drag the class on the calendar to move it (long-press first on phones and tablets). After moving or cancelling, use Share to let the family know.
          </p>
        </div>

        <div className="pb-safe border-t p-4">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" className="w-full text-rose-600 hover:bg-rose-50 hover:text-rose-700" disabled={deleting}>
                {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
                Delete this class
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this class?</AlertDialogTitle>
                <AlertDialogDescription>
                  This removes only this one class from the calendar. To skip a class but keep a record, mark it as
                  Cancelled instead.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <AlertDialogAction onClick={remove}>Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      <CancelClassDialog
        session={{ ...session, cancellation, cancel_reason: cancelReason }}
        studentName={student?.full_name ?? "Student"}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        onAddCompensation={onAddCompensation ? () => onAddCompensation(session) : undefined}
        onCancelled={(patch) => {
          setStatus("cancelled");
          setCancellation(patch.cancellation);
          setCancelReason(patch.cancel_reason);
          onChanged(patch);
        }}
      />
    </>
  );
}
