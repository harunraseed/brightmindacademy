import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { performanceBand } from "@/lib/constants";
import { percent } from "@/lib/format";
import type { Period } from "@/lib/periods";
import type {
  Attendance,
  Board,
  Grade,
  HomeworkState,
  ReportRemarks,
  SessionStatus,
  SubmissionStatus,
} from "@/lib/types";

export interface ReportStudent {
  id: string;
  full_name: string;
  grade: Grade;
  board: Board;
  subjects: string[];
}

export interface ReportClass {
  start: string;
  subject: string | null;
  topic: string | null;
  attendance: Attendance | null;
  status: SessionStatus;
  kind: "regular" | "extra" | "compensation";
  /** Cancelled but counted as absent (student missed it). */
  missed: boolean;
}

export interface ReportHomework {
  id: string;
  title: string;
  subject: string;
  due_at: string;
  state: HomeworkState;
  score: number | null;
  max_score: number | null;
  submitted_at: string | null;
  late: boolean;
}

export interface ReportTest {
  id: string;
  title: string;
  subject: string;
  date: string;
  marks: number | null;
  max: number;
  percent: number | null;
  absent: boolean;
  remarks: string | null;
}

export interface StudentReport {
  student: ReportStudent;
  period: Period;
  generatedAt: string;
  attendance: {
    total: number;
    present: number;
    late: number;
    absent: number;
    excused: number;
    unmarked: number;
    percent: number | null;
    /** Classes the teacher cancelled (not counted) and compensation classes held, for information. */
    cancelledByTeacher: number;
    compensation: number;
  };
  classes: ReportClass[];
  homework: {
    assigned: number;
    submitted: number;
    approved: number;
    needsRevision: number;
    rejected: number;
    missing: number;
    late: number;
    completionPercent: number | null;
    items: ReportHomework[];
  };
  tests: { items: ReportTest[]; averagePercent: number | null };
  /** Up to the last 8 tests (oldest first) ending with this period. */
  trend: { label: string; date: string; subject: string; percent: number }[];
  /** Average % per subject over the 6 months up to the end of the period. */
  subjects: { subject: string; percent: number; count: number }[];
  remarks: ReportRemarks | null;
  overall: { percent: number | null; band: string; tone: ReturnType<typeof performanceBand>["tone"] };
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? round1(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

/**
 * Builds a weekly or monthly report for one student.
 * Pass the signed-in user's client (RLS decides what is visible), or the admin client
 * only after the caller has been verified (e.g. a valid share token).
 */
export async function buildStudentReport(
  client: SupabaseClient,
  student: ReportStudent,
  period: Period,
): Promise<StudentReport> {
  const now = new Date();
  const nowISO = now.toISOString();
  const homeworkFilter = `student_ids.cs.{${student.id}},and(student_ids.is.null,grade.eq.${student.grade},or(board.is.null,board.eq.${student.board}))`;

  const sixMonthsBefore = new Date(new Date(period.endISO).getTime() - 183 * 24 * 3600 * 1000).toISOString().slice(0, 10);

  const [sessionsRes, homeworkRes, resultsRes, remarksRes] = await Promise.all([
    client
      .from("class_sessions")
      .select("start_datetime, subject, topic_covered, attendance, status, cancellation, is_extra, compensates_session_id")
      .eq("student_id", student.id)
      .gte("start_datetime", period.startISO)
      .lt("start_datetime", period.endISO)
      .lte("start_datetime", nowISO)
      .order("start_datetime", { ascending: true }),
    client
      .from("homework")
      .select("id, title, subject, due_at, max_score, homework_submissions(status, score, submitted_at, student_id)")
      .or(homeworkFilter)
      .gte("due_at", period.startISO)
      .lt("due_at", period.endISO)
      .eq("homework_submissions.student_id", student.id)
      .order("due_at", { ascending: true }),
    client
      .from("test_results")
      .select("marks, is_absent, remarks, test:tests!inner(id, title, subject, test_date, max_marks)")
      .eq("student_id", student.id)
      .gte("test.test_date", sixMonthsBefore)
      .lte("test.test_date", period.end),
    client
      .from("report_remarks")
      .select("summary, strengths, improvements")
      .eq("student_id", student.id)
      .eq("period_type", period.type)
      .eq("period_start", period.start)
      .maybeSingle(),
  ]);

  for (const r of [sessionsRes, homeworkRes, resultsRes]) {
    if (r.error) throw new Error(`Could not build the report (${r.error.message}).`);
  }

  // Attendance -----------------------------------------------------------
  // Teacher-cancelled classes are left out. Cancelled classes marked "count as absent" stay in, as absent.
  const allSessions = sessionsRes.data ?? [];
  const cancelledByTeacher = allSessions.filter((s) => s.status === "cancelled" && s.cancellation !== "absent").length;
  const classes: ReportClass[] = allSessions
    .filter((s) => s.status !== "cancelled" || s.cancellation === "absent")
    .map((s) => {
      const missed = s.status === "cancelled";
      return {
        start: s.start_datetime as string,
        subject: (s.subject as string | null) ?? null,
        topic: (s.topic_covered as string | null) ?? null,
        attendance: missed ? "absent" : ((s.attendance as Attendance | null) ?? null),
        status: s.status as SessionStatus,
        kind: s.compensates_session_id ? "compensation" : s.is_extra ? "extra" : "regular",
        missed,
      };
    });
  const count = (a: Attendance) => classes.filter((c) => c.attendance === a).length;
  const present = count("present");
  const late = count("late");
  const absent = count("absent");
  const excused = count("excused");
  const marked = present + late + absent; // excused classes do not count against the student
  const attendance = {
    total: classes.length,
    present,
    late,
    absent,
    excused,
    unmarked: classes.filter((c) => !c.attendance).length,
    percent: percent(present + late, marked),
    cancelledByTeacher,
    compensation: classes.filter((c) => c.kind === "compensation").length,
  };

  // Homework -------------------------------------------------------------
  type HwRow = {
    id: string;
    title: string;
    subject: string;
    due_at: string;
    max_score: number | null;
    homework_submissions: { status: SubmissionStatus; score: number | null; submitted_at: string; student_id: string }[];
  };
  const hwItems: ReportHomework[] = ((homeworkRes.data ?? []) as HwRow[]).map((h) => {
    const sub = h.homework_submissions?.find((s) => s.student_id === student.id) ?? null;
    const state: HomeworkState = sub ? sub.status : new Date(h.due_at) < now ? "overdue" : "pending";
    return {
      id: h.id,
      title: h.title,
      subject: h.subject,
      due_at: h.due_at,
      state,
      score: sub?.score != null ? Number(sub.score) : null,
      max_score: h.max_score != null ? Number(h.max_score) : null,
      submitted_at: sub?.submitted_at ?? null,
      late: Boolean(sub && new Date(sub.submitted_at) > new Date(h.due_at)),
    };
  });
  const submitted = hwItems.filter((h) => h.submitted_at).length;
  const homework = {
    assigned: hwItems.length,
    submitted,
    approved: hwItems.filter((h) => h.state === "approved").length,
    needsRevision: hwItems.filter((h) => h.state === "needs_revision").length,
    rejected: hwItems.filter((h) => h.state === "rejected").length,
    missing: hwItems.filter((h) => h.state === "overdue").length,
    late: hwItems.filter((h) => h.late).length,
    // Only homework that is due (or already handed in) counts, so upcoming work never lowers the score.
    completionPercent: percent(submitted, hwItems.filter((h) => h.submitted_at || h.state === "overdue").length),
    items: hwItems,
  };

  // Tests ----------------------------------------------------------------
  type ResRow = {
    marks: number | null;
    is_absent: boolean;
    remarks: string | null;
    test: { id: string; title: string; subject: string; test_date: string; max_marks: number };
  };
  const allTests: ReportTest[] = ((resultsRes.data ?? []) as unknown as ResRow[])
    .filter((r) => r.test)
    .map((r) => {
      const max = Number(r.test.max_marks);
      const marks = r.marks != null ? Number(r.marks) : null;
      return {
        id: r.test.id,
        title: r.test.title,
        subject: r.test.subject,
        date: r.test.test_date,
        marks,
        max,
        percent: !r.is_absent && marks !== null ? round1((marks / max) * 100) : null,
        absent: r.is_absent,
        remarks: r.remarks,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const periodTests = allTests.filter((t) => t.date >= period.start && t.date <= period.end);
  const tests = { items: periodTests, averagePercent: avg(periodTests.flatMap((t) => (t.percent !== null ? [t.percent] : []))) };

  const trend = allTests
    .filter((t) => t.percent !== null)
    .slice(-8)
    .map((t) => ({ label: t.title, date: t.date, subject: t.subject, percent: t.percent! }));

  const bySubject = new Map<string, number[]>();
  for (const t of allTests) if (t.percent !== null) bySubject.set(t.subject, [...(bySubject.get(t.subject) ?? []), t.percent]);
  const subjects = [...bySubject.entries()]
    .map(([subject, xs]) => ({ subject, percent: avg(xs)!, count: xs.length }))
    .sort((a, b) => b.percent - a.percent);

  // Overall: tests 50%, attendance 30%, homework 20% (re-weighted when a part has no data)
  const parts: [number | null, number][] = [
    [tests.averagePercent, 0.5],
    [attendance.percent, 0.3],
    [homework.completionPercent, 0.2],
  ];
  const usable = parts.filter(([v]) => v !== null) as [number, number][];
  const weight = usable.reduce((a, [, w]) => a + w, 0);
  const overallPercent = weight ? round1(usable.reduce((a, [v, w]) => a + v * w, 0) / weight) : null;
  const band = performanceBand(overallPercent);

  return {
    student,
    period,
    generatedAt: nowISO,
    attendance,
    classes,
    homework,
    tests,
    trend,
    subjects,
    remarks: (remarksRes.data as ReportRemarks | null) ?? null,
    overall: { percent: overallPercent, band: band.label, tone: band.tone },
  };
}

/** Loads the student fields a report needs, with any client that may read the students table. */
export async function loadReportStudent(client: SupabaseClient, studentId: string): Promise<ReportStudent | null> {
  const { data } = await client
    .from("students")
    .select("id, full_name, grade, board, subjects")
    .eq("id", studentId)
    .maybeSingle();
  return (data as ReportStudent | null) ?? null;
}
