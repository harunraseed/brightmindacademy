// Builds iCalendar (.ics) invites (RFC 5545). Pure code with no app imports, so it can be unit tested.

export type IcsMethod = "REQUEST" | "CANCEL";

export interface IcsEvent {
  uid: string;
  sequence: number;
  start: Date;
  durationMinutes: number;
  summary: string;
  description?: string;
  location?: string;
  url?: string;
  /** e.g. "FREQ=WEEKLY;BYDAY=MO,TH" (weekdays in UTC, matching the UTC start) */
  rrule?: string;
  /** Original start of the occurrence being changed inside a recurring series */
  recurrenceId?: Date;
  status?: "CONFIRMED" | "CANCELLED";
  organizer: { name: string; email: string };
  attendees: { email: string; name?: string }[];
  reminderMinutes?: number;
}

export const UTC_DAY_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;

export function toIcsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function escapeIcsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 bytes are folded: CRLF + one space. Multi-byte characters are never split. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const len = encoder.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + len > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += len;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function eventLines(e: IcsEvent, method: IcsMethod, now: Date): string[] {
  const end = new Date(e.start.getTime() + e.durationMinutes * 60_000);
  const status = e.status ?? (method === "CANCEL" ? "CANCELLED" : "CONFIRMED");
  const lines = [
    "BEGIN:VEVENT",
    `UID:${e.uid}`,
    `SEQUENCE:${e.sequence}`,
    `DTSTAMP:${toIcsDate(now)}`,
    `DTSTART:${toIcsDate(e.start)}`,
    `DTEND:${toIcsDate(end)}`,
  ];
  if (e.recurrenceId) lines.push(`RECURRENCE-ID:${toIcsDate(e.recurrenceId)}`);
  else if (e.rrule) lines.push(`RRULE:${e.rrule}`);
  lines.push(`SUMMARY:${escapeIcsText(e.summary)}`);
  if (e.description) lines.push(`DESCRIPTION:${escapeIcsText(e.description)}`);
  if (e.location) lines.push(`LOCATION:${escapeIcsText(e.location)}`);
  if (e.url) lines.push(`URL:${e.url}`);
  lines.push(`ORGANIZER;CN=${escapeIcsText(e.organizer.name)}:mailto:${e.organizer.email}`);
  for (const a of e.attendees) {
    const cn = a.name ? `;CN=${escapeIcsText(a.name)}` : "";
    lines.push(`ATTENDEE${cn};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${a.email}`);
  }
  lines.push(`STATUS:${status}`, "TRANSP:OPAQUE");
  if (status !== "CANCELLED" && e.reminderMinutes) {
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Class reminder", `TRIGGER:-PT${e.reminderMinutes}M`, "END:VALARM");
  }
  lines.push("END:VEVENT");
  return lines;
}

export function buildIcs(method: IcsMethod, events: IcsEvent[], now = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "PRODID:-//BrightMind Academy//Classes//EN",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
    ...events.flatMap((e) => eventLines(e, method, now)),
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
