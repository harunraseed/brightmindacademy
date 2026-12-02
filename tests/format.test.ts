import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildFeeReminderMessage,
  buildWhatsAppUrl,
  deriveFeeStatus,
  formatClockTime,
  formatDuration,
  formatINR,
  initials,
  toWhatsAppNumber,
} from "../src/lib/format.ts";

test("toWhatsAppNumber handles Indian and international formats", () => {
  assert.equal(toWhatsAppNumber("98765 43210"), "919876543210");
  assert.equal(toWhatsAppNumber("+91 98765-43210"), "919876543210");
  assert.equal(toWhatsAppNumber("09876543210"), "919876543210");
  assert.equal(toWhatsAppNumber("+971 50 123 4567"), "971501234567");
  assert.equal(toWhatsAppNumber("00971501234567"), "971501234567");
  assert.equal(toWhatsAppNumber(""), null);
  assert.equal(toWhatsAppNumber("abc"), null);
  assert.equal(toWhatsAppNumber(null), null);
});

test("buildWhatsAppUrl encodes the message", () => {
  const url = buildWhatsAppUrl("9876543210", "Hi & thanks");
  assert.equal(url, "https://wa.me/919876543210?text=Hi%20%26%20thanks");
  assert.equal(buildWhatsAppUrl(undefined, "x"), null);
});

test("fee reminder mentions academy, student, month and amount", () => {
  const msg = buildFeeReminderMessage({ studentName: "Aarav", monthLabel: "December 2026", balance: 3500 });
  assert.match(msg, /BrightMind Academy/);
  assert.match(msg, /Aarav/);
  assert.match(msg, /December 2026/);
  assert.match(msg, /3,500/);
});

test("deriveFeeStatus", () => {
  assert.equal(deriveFeeStatus(3000, 3000, false), "paid");
  assert.equal(deriveFeeStatus(3000, 3500, false), "paid");
  assert.equal(deriveFeeStatus(3000, 1000, false), "partial");
  assert.equal(deriveFeeStatus(3000, 0, false), "pending");
  assert.equal(deriveFeeStatus(3000, 0, true), "overdue");
  assert.equal(deriveFeeStatus(3000, 1000, true), "overdue");
  assert.equal(deriveFeeStatus(0, 0, false), "paid");
});

test("formatting helpers", () => {
  assert.equal(formatClockTime("17:30:00"), "5:30 PM");
  assert.equal(formatClockTime("00:05"), "12:05 AM");
  assert.equal(formatClockTime("12:00"), "12:00 PM");
  assert.equal(formatDuration(45), "45 min");
  assert.equal(formatDuration(60), "1 hr");
  assert.equal(formatDuration(90), "1 hr 30 min");
  assert.equal(formatDuration(120), "2 hrs");
  assert.equal(formatINR(123456), "₹1,23,456");
  assert.equal(initials("aarav kumar sharma"), "AK");
});
