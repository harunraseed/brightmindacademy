import { Badge } from "@/components/ui/badge";
import {
  FEE_STATUS_STYLES,
  gradeStyle,
  SESSION_STATUS_STYLES,
  STUDENT_STATUS_STYLES,
} from "@/lib/constants";
import type { FeeStatus, Grade, SessionStatus, StudentStatus } from "@/lib/types";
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
