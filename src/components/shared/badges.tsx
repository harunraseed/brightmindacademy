import { Badge } from "@/components/ui/badge";
import {
  ATTENDANCE_STYLES,
  FEE_STATUS_STYLES,
  HOMEWORK_STATE_STYLES,
  ROLE_STYLES,
  gradeStyle,
  SESSION_STATUS_STYLES,
  STUDENT_STATUS_STYLES,
} from "@/lib/constants";
import type { Attendance, FeeStatus, Grade, HomeworkState, Role, SessionStatus, StudentStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export function GradeBadge({ grade, className }: { grade: Grade; className?: string }) {
  const s = gradeStyle(grade);
  return (
    <Badge className={cn(s.badge, className)}>
      <span className={cn("size-1.5 rounded-full", s.dot)} />
      {grade}
    </Badge>
  );
}

export function SessionStatusBadge({ status, className }: { status: SessionStatus; className?: string }) {
  const s = SESSION_STATUS_STYLES[status];
  return <Badge className={cn(s.badge, className)}>{s.label}</Badge>;
}

export function FeeStatusBadge({ status, className }: { status: FeeStatus | null; className?: string }) {
  if (!status) {
    return <Badge className={cn("bg-slate-50 text-slate-500 ring-slate-400/20", className)}>Not billed</Badge>;
  }
  const s = FEE_STATUS_STYLES[status];
  return <Badge className={cn(s.badge, className)}>{s.label}</Badge>;
}

export function StudentStatusBadge({ status, className }: { status: StudentStatus; className?: string }) {
  const s = STUDENT_STATUS_STYLES[status];
  return <Badge className={cn(s.badge, className)}>{s.label}</Badge>;
}

export function AttendanceBadge({ value, className }: { value: Attendance | null | undefined; className?: string }) {
  if (!value) return <Badge className={cn("bg-slate-50 text-slate-500 ring-slate-400/20", className)}>Not marked</Badge>;
  const s = ATTENDANCE_STYLES[value];
  return <Badge className={cn(s.badge, className)}>{s.label}</Badge>;
}

export function HomeworkStateBadge({ state, late, className }: { state: HomeworkState; late?: boolean; className?: string }) {
  const s = HOMEWORK_STATE_STYLES[state];
  return (
    <Badge className={cn(s.badge, className)}>
      {s.label}
      {late ? " · late" : ""}
    </Badge>
  );
}

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  const s = ROLE_STYLES[role];
  return <Badge className={cn(s.badge, className)}>{s.label}</Badge>;
}
