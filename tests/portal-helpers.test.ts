import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReportShareMessage, formatBytes, formatMarks, percent, safeFileName } from "../src/lib/format.ts";

test("safeFileName keeps the extension and removes risky characters", () => {
  assert.equal(safeFileName("Chapter 5 (Final)!.PDF"), "Chapter-5-Final.pdf");
  assert.equal(safeFileName("../../etc/passwd"), "passwd");
  assert.equal(safeFileName("फोटो.jpg"), "file.jpg");
  assert.equal(safeFileName("a/b\\c.png"), "c.png");
});

test("percent rounds to one decimal and handles zero", () => {
  assert.equal(percent(2, 3), 66.7);
  assert.equal(percent(0, 0), null);
  assert.equal(percent(5, 5), 100);
});

test("formatMarks drops trailing .0", () => {
  assert.equal(formatMarks(40), "40");
  assert.equal(formatMarks(17.5), "17.5");
  assert.equal(formatMarks(null), "-");
});

test("formatBytes", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(2048), "2 KB");
  assert.equal(formatBytes(5 * 1024 * 1024), "5.0 MB");
});

test("report share message has the link and the period", () => {
  const msg = buildReportShareMessage({ studentName: "Kabir", periodLabel: "November 2026", periodType: "month", link: "https://x.test/r" });
  assert.match(msg, /monthly progress report/);
  assert.match(msg, /https:\/\/x\.test\/r/);
  assert.match(msg, /November 2026/);
});
