import { addDays, addMonths, format, parse } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { APP_TIMEZONE } from "./constants";

/** "yyyy-MM-dd" for today in the instructor's timezone. */
export function todayISODate(tz = APP_TIMEZONE): string {
  return formatInTimeZone(new Date(), tz, "yyyy-MM-dd");
}

/** UTC instants for the start and end of today in the instructor's timezone. */
export function todayRange(tz = APP_TIMEZONE): { start: Date; end: Date } {
  const today = todayISODate(tz);
  const start = fromZonedTime(`${today}T00:00:00`, tz);
  const tomorrow = format(addDays(parse(today, "yyyy-MM-dd", new Date()), 1), "yyyy-MM-dd");
  const end = fromZonedTime(`${tomorrow}T00:00:00`, tz);
  return { start, end };
}

/** "yyyy-MM-01" for the current month in the instructor's timezone. */
export function currentMonthStart(tz = APP_TIMEZONE): string {
  return formatInTimeZone(new Date(), tz, "yyyy-MM-01");
}

/** Accepts "2026-12" or "2026-12-01" (anything else -> null). */
export function normalizeMonth(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(value);
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return `${m[1]}-${m[2]}-01`;
}

export function monthLabel(monthStart: string): string {
  return format(parse(monthStart, "yyyy-MM-dd", new Date()), "MMMM yyyy");
}

/** A list of month options around the current month, newest first. */
export function monthOptions(pastMonths = 12, futureMonths = 1, tz = APP_TIMEZONE) {
  const current = parse(currentMonthStart(tz), "yyyy-MM-dd", new Date());
  const out: { value: string; label: string }[] = [];
  for (let i = futureMonths; i >= -pastMonths; i--) {
    const d = addMonths(current, i);
    out.push({ value: format(d, "yyyy-MM-01"), label: format(d, "MMMM yyyy") });
  }
  return out;
}

export function formatTimeInTz(iso: string | Date, tz = APP_TIMEZONE): string {
  return formatInTimeZone(iso, tz, "h:mm a");
}

export function formatDateInTz(iso: string | Date, pattern = "EEE, d MMM yyyy", tz = APP_TIMEZONE): string {
  return formatInTimeZone(iso, tz, pattern);
}

/** Converts a wall-clock date + time in the app timezone into a UTC ISO string. */
export function zonedDateTimeToISO(date: string, time: string, tz = APP_TIMEZONE): string {
  const t = time.length === 5 ? `${time}:00` : time;
  return fromZonedTime(`${date}T${t}`, tz).toISOString();
}

export function isPastMonth(monthStart: string, tz = APP_TIMEZONE): boolean {
  return monthStart < currentMonthStart(tz);
}

/** Exact UTC start and end of a month (given as "yyyy-MM-01") in the app timezone. */
export function monthRangeISO(monthStart: string, tz = APP_TIMEZONE): { start: string; end: string } {
  const next = format(addMonths(parse(monthStart, "yyyy-MM-dd", new Date()), 1), "yyyy-MM-01");
  return { start: fromZonedTime(`${monthStart}T00:00:00`, tz).toISOString(), end: fromZonedTime(`${next}T00:00:00`, tz).toISOString() };
}

/** ISO weekday (1 = Mon ... 7 = Sun) -> JS weekday (0 = Sun ... 6 = Sat) */
function jsDay(d: Date, tz: string): number {
  return Number(formatInTimeZone(d, tz, "i")) % 7;
}

function addDaysISO(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Next date (today or later) that falls on `dayOfWeek` in the given timezone. */
export function nextDateForWeekday(dayOfWeek: number, tz = APP_TIMEZONE, from = new Date()): string {
  const today = formatInTimeZone(from, tz, "yyyy-MM-dd");
  const diff = (dayOfWeek - jsDay(from, tz) + 7) % 7;
  return addDaysISO(today, diff);
}

/** The next real moment a weekly slot happens (strictly in the future). */
export function nextSlotInstant(dayOfWeek: number, time: string, tz = APP_TIMEZONE, from = new Date()): Date {
  const hhmm = time.slice(0, 5);
  let date = nextDateForWeekday(dayOfWeek, tz, from);
  let instant = fromZonedTime(`${date}T${hhmm}:00`, tz);
  if (instant <= from) {
    date = addDaysISO(date, 7);
    instant = fromZonedTime(`${date}T${hhmm}:00`, tz);
  }
  return instant;
}

/** Your weekly slot (day + time in your timezone) as seen by a student in another timezone. */
export function slotInStudentTz(dayOfWeek: number, time: string, studentTz: string, tz = APP_TIMEZONE) {
  const hhmm = time.slice(0, 5);
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const instant = fromZonedTime(`${nextDateForWeekday(dayOfWeek, tz)}T${hhmm}:00`, tz);
  return {
    dayOfWeek: jsDay(instant, studentTz),
    time: formatInTimeZone(instant, studentTz, "HH:mm"),
    dayShift: jsDay(instant, studentTz) !== dayOfWeek,
  };
}

/** The reverse: the student picks a time in their timezone, we work out your day + time. */
export function studentTimeToSlot(
  dayOfWeek: number,
  time: string,
  newStudentTime: string,
  studentTz: string,
  tz = APP_TIMEZONE,
): { dayOfWeek: number; time: string } | null {
  const hhmm = time.slice(0, 5);
  if (!/^\d{2}:\d{2}$/.test(hhmm) || !/^\d{2}:\d{2}$/.test(newStudentTime)) return null;
  const current = fromZonedTime(`${nextDateForWeekday(dayOfWeek, tz)}T${hhmm}:00`, tz);
  const studentDate = formatInTimeZone(current, studentTz, "yyyy-MM-dd");
  const next = fromZonedTime(`${studentDate}T${newStudentTime}:00`, studentTz);
  return { dayOfWeek: jsDay(next, tz), time: formatInTimeZone(next, tz, "HH:mm") };
}
