import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIcs as build, escapeIcsText, foldLine, toIcsDate } from "../src/lib/email/ics.ts";

// Unfold continuation lines so assertions can look at whole properties.
const buildIcs = (...args: Parameters<typeof build>) => build(...args).replace(/\r\n /g, "");

const base = {
  uid: "abc@brightmind.academy",
  sequence: 7,
  start: new Date("2026-12-07T11:30:00Z"),
  durationMinutes: 90,
  summary: "Physics class - Kabir, Mehta",
  organizer: { name: "BrightMind Academy", email: "teacher@gmail.com" },
  attendees: [{ email: "parent@example.com" }],
};

test("dates are UTC basic format", () => {
  assert.equal(toIcsDate(new Date("2026-12-07T11:30:00.000Z")), "20261207T113000Z");
});

test("text is escaped", () => {
  assert.equal(escapeIcsText("a,b;c\\d\ne"), "a\\,b\;c\\\\d\\ne");
});

test("long lines fold at 75 bytes and unfold back", () => {
  const line = "DESCRIPTION:" + "x".repeat(200);
  const folded = foldLine(line);
  for (const part of folded.split("\r\n")) assert.ok(new TextEncoder().encode(part).length <= 75);
  assert.equal(folded.replace(/\r\n /g, ""), line);
});

test("weekly series invite", () => {
  const ics = buildIcs("REQUEST", [{ ...base, rrule: "FREQ=WEEKLY;BYDAY=MO,WE", location: "https://meet.google.com/abc-defg-hij", reminderMinutes: 15 }]);
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /METHOD:REQUEST\r\n/);
  assert.match(ics, /DTSTART:20261207T113000Z\r\n/);
  assert.match(ics, /DTEND:20261207T130000Z\r\n/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=MO,WE\r\n/);
  assert.match(ics, /SUMMARY:Physics class - Kabir\\, Mehta\r\n/);
  assert.match(ics, /ATTENDEE;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:parent@example.com/);
  assert.match(ics, /STATUS:CONFIRMED/);
  assert.match(ics, /TRIGGER:-PT15M/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
});

test("cancel uses CANCEL + CANCELLED and no alarm", () => {
  const ics = buildIcs("CANCEL", [{ ...base, reminderMinutes: 15 }]);
  assert.match(ics, /METHOD:CANCEL/);
  assert.match(ics, /STATUS:CANCELLED/);
  assert.doesNotMatch(ics, /VALARM/);
});

test("single changed occurrence uses RECURRENCE-ID and no RRULE", () => {
  const ics = buildIcs("REQUEST", [{ ...base, rrule: "FREQ=WEEKLY;BYDAY=MO", recurrenceId: new Date("2026-12-07T11:30:00Z") }]);
  assert.match(ics, /RECURRENCE-ID:20261207T113000Z/);
  assert.doesNotMatch(ics, /RRULE/);
});
