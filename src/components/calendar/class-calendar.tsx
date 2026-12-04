"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import luxonPlugin from "@fullcalendar/luxon3";
import type { EventResizeDoneArg } from "@fullcalendar/interaction";
import type {
  DateSelectArg,
  EventDropArg,
  EventClickArg,
  EventContentArg,
  EventInput,
  EventSourceFuncArg,
} from "@fullcalendar/core";
import { formatInTimeZone } from "date-fns-tz";
import { ChevronLeft, ChevronRight, Loader2, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { getSessionsInRange, refillUpcomingSessions, rescheduleSession } from "@/lib/actions/sessions";
import { APP_TIMEZONE, GRADES, gradeStyle } from "@/lib/constants";
import { zonedDateTimeToISO } from "@/lib/dates";
import type { Grade, SessionWithStudent, StudentLite } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AddExtraClassDialog, type ExtraClassPrefill } from "./add-extra-class-dialog";
import { SessionDrawer } from "./session-drawer";

type ViewType = "timeGridDay" | "timeGridWeek" | "dayGridMonth";
const VIEWS: { value: ViewType; label: string }[] = [
  { value: "timeGridDay", label: "Day" },
  { value: "timeGridWeek", label: "Week" },
  { value: "dayGridMonth", label: "Month" },
];

/** FullCalendar can give "2026-11-30" (month view) or a full timestamp; both become exact UTC. */
function rangeToISO(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? zonedDateTimeToISO(value, "00:00", APP_TIMEZONE)
    : new Date(value).toISOString();
}

function gradeClass(grade: Grade | undefined) {
  return `bm-grade-${parseInt(grade ?? "10", 10) || 10}`;
}

function toEvent(s: SessionWithStudent): EventInput {
  const locked = s.status === "completed" || s.status === "cancelled";
  return {
    id: s.id,
    title: s.student?.full_name ?? s.title,
    start: s.start_datetime,
    end: s.end_datetime,
    classNames: [gradeClass(s.student?.grade), `bm-status-${s.status}`],
    startEditable: !locked,
    durationEditable: !locked,
    extendedProps: { session: s },
  };
}

function renderEvent(arg: EventContentArg) {
  const s = arg.event.extendedProps.session as SessionWithStudent;
  const isMonth = arg.view.type === "dayGridMonth";
  if (isMonth) {
    return (
      <div className="flex min-w-0 items-center gap-1 overflow-hidden px-1 py-0.5 text-[11px] leading-tight">
        <span className="shrink-0 font-semibold tabular-nums">{arg.timeText}</span>
        <span className="bm-event-title truncate">{arg.event.title}</span>
      </div>
    );
  }
  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden leading-tight">
      <span className="bm-event-title truncate text-xs font-semibold">{arg.event.title}</span>
      <span className="truncate text-[11px] opacity-80">{s.subject ?? ""}{s.compensates_session_id ? " · Compensation" : s.is_extra ? " · Extra" : ""}</span>
      <span className="truncate text-[11px] opacity-70 tabular-nums">{arg.timeText}</span>
    </div>
  );
}

export function ClassCalendar({ students, emailEnabled }: { students: StudentLite[]; emailEnabled: boolean }) {
  const calendarRef = useRef<FullCalendar>(null);
  const supabase = useMemo(() => createClient(), []);
  const [view, setView] = useState<ViewType>("timeGridWeek");
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [gradeFilter, setGradeFilter] = useState<Grade | "all">("all");
  const gradeFilterRef = useRef<Grade | "all">("all");

  const [selected, setSelected] = useState<SessionWithStudent | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [prefill, setPrefill] = useState<ExtraClassPrefill | undefined>();
  const [refilling, startRefill] = useTransition();

  const api = () => calendarRef.current?.getApi();
  const refetch = useCallback(() => calendarRef.current?.getApi().refetchEvents(), []);

  // Phones start on the Day view, tablets and desktops on the Week view.
  useEffect(() => {
    if (window.matchMedia("(max-width: 639px)").matches) {
      calendarRef.current?.getApi().changeView("timeGridDay");
    }
  }, []);

  // Live updates: refresh when sessions change anywhere (another device, the dashboard...).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase
      .channel("class_sessions_calendar")
      .on("postgres_changes", { event: "*", schema: "public", table: "class_sessions" }, () => {
        clearTimeout(timer);
        timer = setTimeout(refetch, 400);
      })
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [supabase, refetch]);

  const fetchEvents = useCallback(
    async (info: EventSourceFuncArg, success: (events: EventInput[]) => void, failure: (err: Error) => void) => {
      const res = await getSessionsInRange(rangeToISO(info.startStr), rangeToISO(info.endStr));
      if (!res.ok) {
        toast.error("Could not load classes", { description: res.error, id: "calendar-load-error" });
        failure(new Error(res.error));
        return;
      }
      const filter = gradeFilterRef.current;
      success(
        (res.data ?? []).filter((s) => filter === "all" || s.student?.grade === filter).map(toEvent),
      );
    },
    [],
  );

  function applyGradeFilter(next: Grade | "all") {
    gradeFilterRef.current = next;
    setGradeFilter(next);
    refetch();
  }

  // Only user drags/resizes land here (not programmatic setProp calls).
  async function handleEventMove(info: EventDropArg | EventResizeDoneArg) {
    const { event } = info;
    if (!event.startStr || !event.endStr) {
      info.revert();
      return;
    }
    const res = await rescheduleSession(
      event.id,
      new Date(event.startStr).toISOString(),
      new Date(event.endStr).toISOString(),
    );
    if (!res.ok) {
      info.revert();
      toast.error(res.error);
      return;
    }
    toast.success(`Moved to ${formatInTimeZone(new Date(event.startStr), APP_TIMEZONE, "EEE d MMM, h:mm a")}`);
    const session = event.extendedProps.session as SessionWithStudent;
    const updated: SessionWithStudent = {
      ...session,
      start_datetime: new Date(event.startStr).toISOString(),
      end_datetime: new Date(event.endStr).toISOString(),
      status: res.data?.status ?? session.status,
    };
    event.setExtendedProp("session", updated);
    event.setProp("classNames", [gradeClass(updated.student?.grade), `bm-status-${updated.status}`]);
  }

  function handleEventClick(info: EventClickArg) {
    info.jsEvent.preventDefault();
    setSelected(info.event.extendedProps.session as SessionWithStudent);
    setDrawerOpen(true);
  }

  function handleSelect(info: DateSelectArg) {
    const start = new Date(info.startStr);
    const end = new Date(info.endStr);
    const minutes = Math.round((end.getTime() - start.getTime()) / 60000);
    setPrefill({
      date: formatInTimeZone(start, APP_TIMEZONE, "yyyy-MM-dd"),
      start_time: info.allDay ? "17:00" : formatInTimeZone(start, APP_TIMEZONE, "HH:mm"),
      duration_minutes: info.allDay ? 60 : minutes,
    });
    setAddOpen(true);
    api()?.unselect();
  }

  function openAdd() {
    setPrefill(undefined);
    setAddOpen(true);
  }

  function refill() {
    startRefill(async () => {
      const res = await refillUpcomingSessions();
      if (res.ok) {
        toast.success(
          res.data?.created ? `${res.data.created} new class${res.data.created > 1 ? "es" : ""} added` : "Calendar is already up to date",
        );
        refetch();
      } else toast.error(res.error);
    });
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border bg-card shadow-xs">
            <Button variant="ghost" size="icon-sm" onClick={() => api()?.prev()} aria-label="Previous">
              <ChevronLeft />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => api()?.today()} className="px-2.5">
              Today
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={() => api()?.next()} aria-label="Next">
              <ChevronRight />
            </Button>
          </div>
          <h2 className="min-w-0 truncate text-base font-semibold text-slate-900 sm:text-lg">{title}</h2>
          {loading && <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex flex-1 rounded-lg bg-slate-100 p-1 sm:flex-none" role="tablist" aria-label="Calendar view">
            {VIEWS.map((v) => (
              <button
                key={v.value}
                role="tab"
                aria-selected={view === v.value}
                onClick={() => api()?.changeView(v.value)}
                className={cn(
                  "h-8 flex-1 rounded-md px-3 text-sm font-medium text-slate-600 transition sm:h-7 sm:flex-none",
                  view === v.value && "bg-card text-slate-900 shadow-xs",
                )}
              >
                {v.label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={refill} disabled={refilling} title="Create classes for the next 4 weeks" aria-label="Refill next 4 weeks">
            <RefreshCw className={cn(refilling && "animate-spin")} />
            <span className="hidden sm:inline">Refill 4 weeks</span>
          </Button>
          <Button size="sm" variant="brand" onClick={openAdd}>
            <Plus />
            <span className="sm:hidden">Extra</span>
            <span className="hidden sm:inline">Add class</span>
          </Button>
        </div>
      </div>

      {/* Grade filter */}
      <div className="flex items-center gap-2">
        <Select value={gradeFilter} onValueChange={(v) => applyGradeFilter(v as Grade | "all")}>
          <SelectTrigger className="h-9 w-full sm:w-56" aria-label="Filter by grade">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All grades</SelectItem>
            {GRADES.map((g) => (
              <SelectItem key={g} value={g}>
                <span className="inline-flex items-center gap-2">
                  <span className={cn("size-2.5 rounded-full", gradeStyle(g).dot)} />
                  {gradeStyle(g).label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="hidden text-xs text-muted-foreground md:block">
          Colours: <span className="font-medium text-blue-600">10th blue</span>,{" "}
          <span className="font-medium text-emerald-600">11th emerald</span>,{" "}
          <span className="font-medium text-violet-600">12th purple</span>
        </p>
      </div>

      <Card className="bm-calendar overflow-hidden p-2 sm:p-3">
        <div className="h-[calc(100dvh-17rem)] min-h-[440px] md:h-[calc(100dvh-15rem)]">
          <FullCalendar
            ref={calendarRef}
            plugins={[luxonPlugin, dayGridPlugin, timeGridPlugin, interactionPlugin]}
            timeZone={APP_TIMEZONE}
            initialView="timeGridWeek"
            headerToolbar={false}
            height="100%"
            firstDay={1}
            nowIndicator
            allDaySlot={false}
            slotMinTime="06:00:00"
            slotMaxTime="23:00:00"
            scrollTime="15:00:00"
            slotDuration="00:30:00"
            snapDuration="00:15:00"
            slotLabelFormat={{ hour: "numeric", minute: "2-digit", meridiem: "short" }}
            eventTimeFormat={{ hour: "numeric", minute: "2-digit", meridiem: "short" }}
            dayHeaderFormat={view === "timeGridWeek" ? { weekday: "short", day: "numeric" } : { weekday: "long" }}
            dayMaxEvents={3}
            editable
            eventStartEditable
            eventDurationEditable
            selectable
            selectMirror
            longPressDelay={350}
            eventLongPressDelay={350}
            selectLongPressDelay={500}
            events={fetchEvents}
            eventContent={renderEvent}
            eventClick={handleEventClick}
            eventDrop={handleEventMove}
            eventResize={handleEventMove}
            select={handleSelect}
            loading={setLoading}
            datesSet={(arg) => {
              setTitle(arg.view.title);
              setView(arg.view.type as ViewType);
            }}
          />
        </div>
      </Card>

      <SessionDrawer
        emailEnabled={emailEnabled}
        session={selected}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onChanged={(patch) => {
          if (patch && selected) setSelected({ ...selected, ...patch });
          refetch();
        }}
        onAddCompensation={(s) => {
          setPrefill({
            kind: "compensation",
            compensates_session_id: s.id,
            student_id: s.student_id,
            subject: s.subject ?? undefined,
            duration_minutes: Math.round((new Date(s.end_datetime).getTime() - new Date(s.start_datetime).getTime()) / 60000),
          });
          setDrawerOpen(false);
          setAddOpen(true);
        }}
      />
      <AddExtraClassDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        students={students}
        prefill={prefill}
        onCreated={refetch}
      />
    </div>
  );
}
