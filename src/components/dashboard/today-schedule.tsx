"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GradeBadge, SessionStatusBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { MeetButton } from "@/components/shared/meet-button";
import { updateSessionStatus } from "@/lib/actions/sessions";
import { gradeStyle } from "@/lib/constants";
import { formatTimeInTz } from "@/lib/dates";
import type { SessionWithStudent } from "@/lib/types";
import { cn } from "@/lib/utils";

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function TodaySchedule({ sessions }: { sessions: SessionWithStudent[] }) {
  const now = useNow();
  const nextUpId = sessions.find(
    (s) => s.status !== "cancelled" && s.status !== "completed" && new Date(s.end_datetime).getTime() > now,
  )?.id;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-center justify-between border-b">
        <div>
          <CardTitle>Today&apos;s schedule</CardTitle>
          <CardDescription>{sessions.length ? `${sessions.length} class${sessions.length > 1 ? "es" : ""}` : "No classes"}</CardDescription>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/calendar">Open calendar</Link>
        </Button>
      </CardHeader>
      {sessions.length === 0 ? (
        <EmptyState
          illustration="relax"
          title="No classes today"
          description="Enjoy the break, or add an extra class from the calendar."
          compact
        />
      ) : (
        <ul className="divide-y">
          {sessions.map((s) => (
            <SessionRow key={s.id} session={s} now={now} isNext={s.id === nextUpId} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function SessionRow({ session: s, now, isNext }: { session: SessionWithStudent; now: number; isNext: boolean }) {
  const [pending, startTransition] = useTransition();
  const start = new Date(s.start_datetime).getTime();
  const end = new Date(s.end_datetime).getTime();
  const live = now >= start && now < end && s.status !== "cancelled";
  const done = s.status === "completed" || s.status === "cancelled";
  const grade = s.student?.grade ?? "10th";
  const meetLink = s.gmeet_link || s.student?.gmeet_link;

  function markCompleted() {
    startTransition(async () => {
      const res = await updateSessionStatus(s.id, "completed");
      if (res.ok) toast.success("Marked as completed");
      else toast.error(res.error);
    });
  }

  return (
    <li
      className={cn(
        "flex flex-col gap-3 border-l-4 px-4 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5",
        gradeStyle(grade).bar,
        live && "bg-emerald-50/60",
        done && "opacity-70",
      )}
    >
      <div className="flex w-full items-start gap-3 sm:w-auto sm:flex-1">
        <div className="w-[76px] shrink-0 pt-0.5">
          <p className="text-sm font-semibold text-slate-900 tabular-nums">{formatTimeInTz(s.start_datetime)}</p>
          <p className="text-xs text-muted-foreground tabular-nums">{formatTimeInTz(s.end_datetime)}</p>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className={cn("truncate font-medium text-slate-900", s.status === "cancelled" && "line-through")}>
              {s.student?.full_name ?? "Unknown student"}
            </p>
            <GradeBadge grade={grade} />
            {live && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                <span className="size-1.5 animate-pulse rounded-full bg-white" /> Live now
              </span>
            )}
            {!live && isNext && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                <Clock className="size-3" /> Next up
              </span>
            )}
          </div>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {s.subject ?? s.title}
            {s.compensates_session_id ? " · Compensation class" : s.is_extra ? " · Extra class" : ""}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 pl-[88px] sm:pl-0">
        {s.status !== "scheduled" && s.status !== "rescheduled" ? (
          <SessionStatusBadge status={s.status} />
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={markCompleted}
            disabled={pending}
            className="text-slate-600"
            title="Mark as completed"
          >
            {pending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
            <span className="hidden lg:inline">Done</span>
          </Button>
        )}
        {s.status !== "cancelled" && <MeetButton href={meetLink} size={live || isNext ? "default" : "sm"} />}
      </div>
    </li>
  );
}
