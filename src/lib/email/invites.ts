import "server-only";
import { fromZonedTime } from "date-fns-tz";
import { APP_NAME, APP_TIMEZONE, DAYS, tzShortLabel } from "@/lib/constants";
import { formatDateInTz, formatTimeInTz, nextSlotInstant, slotInStudentTz } from "@/lib/dates";
import { formatClockTime, formatDuration } from "@/lib/format";
import type { ClassSession, Schedule, Student } from "@/lib/types";
import { buildIcs, UTC_DAY_CODES, type IcsEvent } from "./ics";
import { organizer, sendMail } from "./mailer";

type Slot = Pick<Schedule, "day_of_week" | "start_time" | "duration_minutes" | "subject">;
type StudentInfo = Pick<
  Student,
  "id" | "full_name" | "timezone" | "gmeet_link" | "status" | "parent_email" | "student_email" | "invite_parent" | "invite_student"
>;

/** Weekly slots that share time, length and subject become ONE recurring calendar event. */
export interface SeriesGroup {
  key: string;
  uid: string;
  start: Date;
  byday: string[];
  teacherDays: number[];
  time: string;
  duration: number;
  subject: string;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const sequence = () => Math.floor(Date.now() / 1000);

export function groupSlots(studentId: string, slots: Slot[]): SeriesGroup[] {
  const groups = new Map<string, SeriesGroup>();
  for (const s of slots) {
    const instant = nextSlotInstant(s.day_of_week, s.start_time, APP_TIMEZONE);
    const utcTime = instant.toISOString().slice(11, 16).replace(":", "");
    const key = `${utcTime}-${s.duration_minutes}-${slug(s.subject)}`;
    const g = groups.get(key) ?? {
      key,
      uid: `${studentId}-${key}@brightmind.academy`,
      start: instant,
      byday: [],
      teacherDays: [],
      time: s.start_time.slice(0, 5),
      duration: s.duration_minutes,
      subject: s.subject,
    };
    if (instant < g.start) g.start = instant;
    const code = UTC_DAY_CODES[instant.getUTCDay()]!;
    if (!g.byday.includes(code)) g.byday.push(code);
    if (!g.teacherDays.includes(s.day_of_week)) g.teacherDays.push(s.day_of_week);
    groups.set(key, g);
  }
  return [...groups.values()];
}

function dayList(days: number[]) {
  return [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAYS[d]!.short).join(", ");
}

function groupLine(g: SeriesGroup, studentTz: string) {
  const ours = `${dayList(g.teacherDays)} at ${formatClockTime(g.time)} ${tzShortLabel(APP_TIMEZONE)}`;
  if (studentTz === APP_TIMEZONE) return `${ours} (${formatDuration(g.duration)})`;
  const theirs = g.teacherDays
    .map((d) => slotInStudentTz(d, g.time, studentTz))
    .filter(Boolean) as { dayOfWeek: number; time: string }[];
  const theirDays = dayList(theirs.map((t) => t.dayOfWeek));
  const theirTime = theirs[0] ? formatClockTime(theirs[0].time) : "";
  return `${ours} = ${theirDays} at ${theirTime} ${tzShortLabel(studentTz)} (${formatDuration(g.duration)})`;
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function emailHtml(title: string, lines: string[], meetLink?: string | null) {
  const button = meetLink
    ? `<p style="margin:24px 0"><a href="${escapeHtml(meetLink)}" style="background:#059669;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Join Google Meet</a></p>
       <p style="color:#64748b;font-size:13px">Meet link: <a href="${escapeHtml(meetLink)}">${escapeHtml(meetLink)}</a></p>`
    : "";
  return `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;color:#0f172a">
    <div style="background:#1e1b4b;color:#fff;padding:16px 20px;border-radius:12px 12px 0 0;font-weight:700">${escapeHtml(APP_NAME)}</div>
    <div style="border:1px solid #e5e7eb;border-top:0;padding:20px;border-radius:0 0 12px 12px">
      <h2 style="margin:0 0 12px;font-size:18px">${escapeHtml(title)}</h2>
      ${lines.map((l) => `<p style="margin:6px 0;line-height:1.5">${escapeHtml(l)}</p>`).join("")}
      ${button}
      <p style="color:#64748b;font-size:13px;margin-top:20px">Accept the calendar invite to get reminders. Times update automatically in your calendar's time zone.</p>
    </div></div>`;
}

export function recipientsFor(student: Pick<StudentInfo, "parent_email" | "student_email">, parent: boolean, studentToo: boolean, others: string[] = []) {
  const list = [parent ? student.parent_email : null, studentToo ? student.student_email : null, ...others].filter(
    (e): e is string => Boolean(e),
  );
  return [...new Set(list.map((e) => e.toLowerCase()))];
}

function seriesEvent(g: SeriesGroup, student: StudentInfo, to: string[], cancelled = false): IcsEvent {
  const link = student.gmeet_link ?? undefined;
  return {
    uid: g.uid,
    sequence: sequence(),
    start: g.start,
    durationMinutes: g.duration,
    rrule: `FREQ=WEEKLY;BYDAY=${g.byday.join(",")}`,
    summary: `${g.subject} class - ${student.full_name} (${APP_NAME})`,
    description: [
      `${g.subject} with ${APP_NAME}`,
      `Every ${groupLine(g, student.timezone)}`,
      link ? `Join: ${link}` : "The Google Meet link will be shared before class.",
    ].join("\n"),
    location: link,
    url: link,
    status: cancelled ? "CANCELLED" : "CONFIRMED",
    organizer: organizer(),
    attendees: to.map((email) => ({ email })),
    reminderMinutes: 15,
  };
}

/**
 * Sends (or updates) the weekly class invites for one student, and cancels series
 * that no longer exist. Returns how many emails went out.
 */
export async function sendScheduleInvites(opts: {
  student: StudentInfo;
  slots: Slot[];
  previous?: { student: StudentInfo; slots: Slot[] } | null;
}): Promise<{ sent: number; cancelled: number; unchanged: boolean; recipients: string[] }> {
  const { student, slots, previous } = opts;
  const to = recipientsFor(student, student.invite_parent, student.invite_student);
  const newGroups = student.status === "active" ? groupSlots(student.id, slots) : [];

  const prevTo = previous ? recipientsFor(previous.student, previous.student.invite_parent, previous.student.invite_student) : [];
  const oldGroups = previous && previous.student.status === "active" && prevTo.length ? groupSlots(student.id, previous.slots) : [];

  const sameKeys =
    oldGroups.length === newGroups.length &&
    newGroups.every((g) => oldGroups.some((o) => o.key === g.key && o.teacherDays.join() === g.teacherDays.join()));
  const unchanged =
    Boolean(previous) &&
    sameKeys &&
    previous!.student.gmeet_link === student.gmeet_link &&
    previous!.student.status === student.status &&
    prevTo.join() === to.join();
  if (unchanged) return { sent: 0, cancelled: 0, unchanged: true, recipients: to };

  let sent = 0;
  let cancelled = 0;

  // Cancel series that were sent before but are gone now.
  const gone = oldGroups.filter((o) => !newGroups.some((g) => g.key === o.key));
  const cancelTo = [...new Set([...prevTo, ...to])];
  for (const g of gone) {
    if (!cancelTo.length) break;
    await sendMail({
      to: cancelTo,
      subject: `Cancelled: ${g.subject} classes for ${student.full_name} (${APP_NAME})`,
      text: `The weekly ${g.subject} classes (${groupLine(g, student.timezone)}) have been cancelled or moved. A new invite will follow if the time changed.`,
      html: emailHtml(`${g.subject} classes cancelled`, [
        `The weekly ${g.subject} classes for ${student.full_name} have been cancelled or moved.`,
        `Was: every ${groupLine(g, student.timezone)}`,
        "If the time changed, you will receive a new invite.",
      ]),
      ics: { method: "CANCEL", content: buildIcs("CANCEL", [seriesEvent(g, student, cancelTo, true)]) },
    });
    cancelled++;
  }

  if (!to.length) return { sent, cancelled, unchanged: false, recipients: to };

  for (const g of newGroups) {
    const line = groupLine(g, student.timezone);
    await sendMail({
      to,
      subject: `Class schedule: ${g.subject} for ${student.full_name}, every ${dayList(g.teacherDays)} (${APP_NAME})`,
      text: `Weekly ${g.subject} classes for ${student.full_name}: every ${line}.${student.gmeet_link ? ` Join: ${student.gmeet_link}` : ""}`,
      html: emailHtml(`Weekly ${g.subject} classes for ${student.full_name}`, [
        `Every ${line}`,
        `First class: ${formatDateInTz(g.start, "EEEE, d MMMM yyyy")}`,
      ], student.gmeet_link),
      ics: { method: "REQUEST", content: buildIcs("REQUEST", [seriesEvent(g, student, to)]) },
    });
    sent++;
  }
  return { sent, cancelled, unchanged: false, recipients: to };
}

/** Invite (or cancellation) for ONE class, e.g. an extra class or a rescheduled one. */
export async function sendSessionInvite(opts: {
  session: ClassSession;
  student: StudentInfo;
  schedule: Slot | null;
  to: string[];
}) {
  const { session, student, schedule, to } = opts;
  const link = session.gmeet_link || student.gmeet_link || undefined;
  const cancelled = session.status === "cancelled";
  const start = new Date(session.start_datetime);
  const duration = Math.round((new Date(session.end_datetime).getTime() - start.getTime()) / 60_000);
  const subject = session.subject ?? session.title;

  // If this class belongs to a weekly series that was already sent as an invite,
  // update just this one occurrence inside that series.
  let uid = `session-${session.id}@brightmind.academy`;
  let recurrenceId: Date | undefined;
  if (schedule && session.occurrence_date && (student.invite_parent || student.invite_student)) {
    const [group] = groupSlots(student.id, [schedule]);
    if (group) {
      uid = group.uid;
      recurrenceId = fromZonedTime(`${session.occurrence_date}T${schedule.start_time.slice(0, 5)}:00`, APP_TIMEZONE);
    }
  }

  const when = `${formatDateInTz(start, "EEEE, d MMMM")} at ${formatTimeInTz(start)} ${tzShortLabel(APP_TIMEZONE)}`;
  const studentWhen =
    student.timezone !== APP_TIMEZONE
      ? ` (${formatDateInTz(start, "EEE d MMM", student.timezone)}, ${formatTimeInTz(start, student.timezone)} ${tzShortLabel(student.timezone)})`
      : "";

  const event: IcsEvent = {
    uid,
    sequence: sequence(),
    start,
    durationMinutes: duration,
    recurrenceId,
    summary: `${subject} class - ${student.full_name} (${APP_NAME})`,
    description: [`${subject} with ${APP_NAME}`, `${when}${studentWhen}`, link ? `Join: ${link}` : ""].filter(Boolean).join("\n"),
    location: link,
    url: link,
    status: cancelled ? "CANCELLED" : "CONFIRMED",
    organizer: organizer(),
    attendees: to.map((email) => ({ email })),
    reminderMinutes: 15,
  };

  await sendMail({
    to,
    subject: `${cancelled ? "Cancelled: " : ""}${subject} class for ${student.full_name} on ${formatDateInTz(start, "EEE d MMM")}, ${formatTimeInTz(start)} ${tzShortLabel(APP_TIMEZONE)}`,
    text: `${cancelled ? "Cancelled: " : ""}${subject} class for ${student.full_name}, ${when}${studentWhen}.${link && !cancelled ? ` Join: ${link}` : ""}`,
    html: emailHtml(
      cancelled ? `${subject} class cancelled` : `${subject} class for ${student.full_name}`,
      [`${when}${studentWhen}`, `Duration: ${formatDuration(duration)}`],
      cancelled ? null : link,
    ),
    ics: { method: cancelled ? "CANCEL" : "REQUEST", content: buildIcs(cancelled ? "CANCEL" : "REQUEST", [event]) },
  });
}
