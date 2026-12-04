import { addDays, addMonths, format, parse, startOfWeek } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { APP_TIMEZONE } from "./constants";
import type { PeriodType } from "./types";

export interface Period {
  type: PeriodType;
  /** first day, "yyyy-MM-dd" */
  start: string;
  /** last day (inclusive), "yyyy-MM-dd" */
  end: string;
  /** UTC instants covering the whole period in the academy's timezone */
  startISO: string;
  endISO: string;
  label: string;
  shortLabel: string;
}

const parseDay = (d: string) => parse(d, "yyyy-MM-dd", new Date());
const fmt = (d: Date) => format(d, "yyyy-MM-dd");

/** Week = Monday to Sunday. Month = calendar month. Any date inside the period works as input. */
export function makePeriod(type: PeriodType, anyDay?: string, tz = APP_TIMEZONE): Period {
  const day = anyDay && /^\d{4}-\d{2}-\d{2}$/.test(anyDay) ? anyDay : formatInTimeZone(new Date(), tz, "yyyy-MM-dd");
  const d = parseDay(day);
  let start: Date;
  let next: Date;
  if (type === "week") {
    start = startOfWeek(d, { weekStartsOn: 1 });
    next = addDays(start, 7);
  } else {
    start = new Date(d.getFullYear(), d.getMonth(), 1);
    next = addMonths(start, 1);
  }
  const last = addDays(next, -1);
  const startISO = fromZonedTime(`${fmt(start)}T00:00:00`, tz).toISOString();
  const endISO = fromZonedTime(`${fmt(next)}T00:00:00`, tz).toISOString();
  const label =
    type === "week"
      ? `${format(start, "d MMM")} - ${format(last, start.getFullYear() === last.getFullYear() ? "d MMM yyyy" : "d MMM yyyy")}`
      : format(start, "MMMM yyyy");
  return {
    type,
    start: fmt(start),
    end: fmt(last),
    startISO,
    endISO,
    label,
    shortLabel: type === "week" ? `Week of ${format(start, "d MMM")}` : format(start, "MMM yyyy"),
  };
}

export function shiftPeriod(p: Period, by: number): Period {
  const d = parseDay(p.start);
  const moved = p.type === "week" ? addDays(d, 7 * by) : addMonths(d, by);
  return makePeriod(p.type, fmt(moved));
}

/** True when the period has not started yet (no report to show). */
export function isFuturePeriod(p: Period, tz = APP_TIMEZONE): boolean {
  return p.start > formatInTimeZone(new Date(), tz, "yyyy-MM-dd");
}

/** Recent periods for a picker, newest first. */
export function recentPeriods(type: PeriodType, count: number, tz = APP_TIMEZONE): Period[] {
  const out: Period[] = [];
  let p = makePeriod(type, undefined, tz);
  for (let i = 0; i < count; i++) {
    out.push(p);
    p = shiftPeriod(p, -1);
  }
  return out;
}
