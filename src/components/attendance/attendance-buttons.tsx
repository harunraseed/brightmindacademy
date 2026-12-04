"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { markAttendance } from "@/lib/actions/attendance";
import { ATTENDANCE_OPTIONS, ATTENDANCE_STYLES } from "@/lib/constants";
import type { Attendance } from "@/lib/types";
import { cn } from "@/lib/utils";

/** P / L / A / E toggle. Tap the selected one again to clear it. Saves instantly. */
export function AttendanceButtons({
  sessionId,
  value,
  disabled,
  compact,
  onChange,
}: {
  sessionId: string;
  value: Attendance | null | undefined;
  disabled?: boolean;
  compact?: boolean;
  onChange?: (v: Attendance | null) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(value ?? null);

  function pick(v: Attendance) {
    const next = optimistic === v ? null : v;
    startTransition(async () => {
      setOptimistic(next);
      const res = await markAttendance(sessionId, next);
      if (!res.ok) toast.error(res.error);
      else onChange?.(next);
    });
  }

  return (
    <div className={cn("inline-flex gap-1", pending && "opacity-70")} role="group" aria-label="Attendance">
      {ATTENDANCE_OPTIONS.map((a) => {
        const s = ATTENDANCE_STYLES[a];
        const on = optimistic === a;
        return (
          <button
            key={a}
            type="button"
            disabled={disabled}
            data-on={on}
            aria-pressed={on}
            title={s.label}
            onClick={() => pick(a)}
            className={cn(
              "rounded-md border bg-card font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-40",
              compact ? "h-8 w-8 text-xs" : "h-9 px-2.5 text-xs sm:text-sm",
              s.button,
            )}
          >
            {compact ? s.short : s.label}
          </button>
        );
      })}
    </div>
  );
}
