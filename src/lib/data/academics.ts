import "server-only";
import { friendlyError } from "@/lib/actions/errors";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { APP_TIMEZONE } from "@/lib/constants";
import { zonedDateTimeToISO } from "@/lib/dates";
import type { Period } from "@/lib/periods";
import { buildStudentReport, type StudentReport } from "@/lib/reports/build";
import { signPaths } from "@/lib/storage";
import { createAdminClient, isAdminClientConfigured } from "@/lib/supabase/admin";
import type {
  Board,
  Grade,
  Homework,
  HomeworkSubmission,
  ManagedUser,
  Profile,
  Schedule,
  SessionWithStudent,
  SignedFile,
  Student,
  StudentStatus,
  Test,
  TestResult,
  Worksheet,
} from "@/lib/types";

function fail(error: Parameters<typeof friendlyError>[0], what: string): never {
  throw new Error(friendlyError(error, `Could not load ${what}.`));
}

export type RosterStudent = Pick<Student, "id" | "full_name" | "grade" | "board" | "status" | "subjects">;

/** Is this homework / test meant for this student? (same rule as the database) */
export function targetsStudent(item: { grade: Grade; board: Board | null; student_ids?: string[] | null }, s: RosterStudent): boolean {
  if (item.student_ids && item.student_ids.length) return item.student_ids.includes(s.id);
  return item.grade === s.grade && (item.board === null || item.board === s.board);
}

export async function getRoster(includeInactive = false): Promise<RosterStudent[]> {
  const { supabase } = await requireStaff();
  let q = supabase.from("students").select("id, full_name, grade, board, status, subjects").order("full_name");
  if (!includeInactive) q = q.eq("status", "active");
  const { data, error } = await q;
  if (error) fail(error, "students");
  return (data ?? []) as RosterStudent[];
}

// ---------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------
export async function getAttendanceDay(date: string): Promise<SessionWithStudent[]> {
  const { supabase } = await requireStaff();
  const start = zonedDateTimeToISO(date, "00:00", APP_TIMEZONE);
  const end = new Date(new Date(start).getTime() + 24 * 3600 * 1000).toISOString();
  const { data, error } = await supabase
    .from("class_sessions")
    .select("*, student:students(id, full_name, grade, board, subjects, city_location, timezone, student_phone, parent_phone, student_email, parent_email, invite_parent, invite_student, gmeet_link)")
    .gte("start_datetime", start)
    .lt("start_datetime", end)
    .order("start_datetime");
  if (error) fail(error, "classes");
  return (data ?? []) as SessionWithStudent[];
}

// ---------------------------------------------------------------------
// Homework
// ---------------------------------------------------------------------
export type HomeworkRow = Homework & {
  target: number;
  counts: { submitted: number; approved: number; needs_revision: number; rejected: number };
};

export async function getHomeworkList(): Promise<{ items: HomeworkRow[]; roster: RosterStudent[] }> {
  const { supabase } = await requireStaff();
  const [hwRes, roster] = await Promise.all([
    supabase
      .from("homework")
      .select("*, homework_submissions(status)")
      .order("due_at", { ascending: false })
      .limit(300),
    getRoster(),
  ]);
  if (hwRes.error) fail(hwRes.error, "homework");
  const items = (hwRes.data ?? []).map((h) => {
    const subs = (h.homework_submissions ?? []) as { status: HomeworkSubmission["status"] }[];
    const counts = { submitted: 0, approved: 0, needs_revision: 0, rejected: 0 };
    subs.forEach((s) => counts[s.status]++);
    const { homework_submissions: _omit, ...rest } = h as Homework & { homework_submissions: unknown };
    void _omit;
    return {
      ...(rest as Homework),
      max_score: rest.max_score != null ? Number(rest.max_score) : null,
      target: roster.filter((s) => targetsStudent(rest as Homework, s)).length,
      counts,
    };
  });
  return { items, roster };
}

export type SubmissionWithFiles = HomeworkSubmission & { files: SignedFile[] };
export type HomeworkStudentRow = { student: RosterStudent; submission: SubmissionWithFiles | null };

export async function getHomeworkDetail(id: string) {
  const { supabase } = await requireStaff();
  const { data: hw, error } = await supabase.from("homework").select("*").eq("id", id).maybeSingle();
  if (error) fail(error, "homework");
  if (!hw) return null;
  const homework = { ...(hw as Homework), max_score: hw.max_score != null ? Number(hw.max_score) : null };

  const [{ data: subs, error: subError }, roster] = await Promise.all([
    supabase.from("homework_submissions").select("*").eq("homework_id", id),
    getRoster(true),
  ]);
  if (subError) fail(subError, "submissions");
  const submissions = (subs ?? []) as HomeworkSubmission[];
  const allPaths = submissions.flatMap((s) => s.file_paths.map((p) => ({ path: p })));
  const signed = await signPaths("submissions", allPaths, { expiresIn: 60 * 60 });
  const byPath = new Map(signed.map((f) => [f.path, f]));

  const subByStudent = new Map(
    submissions.map((s) => [
      s.student_id,
      { ...s, score: s.score != null ? Number(s.score) : null, files: s.file_paths.map((p) => byPath.get(p)!).filter(Boolean) },
    ]),
  );
  const rows: HomeworkStudentRow[] = roster
    .filter((s) => (s.status === "active" && targetsStudent(homework, s)) || subByStudent.has(s.id))
    .map((s) => ({ student: s, submission: subByStudent.get(s.id) ?? null }));

  const attachment = homework.attachment_path
    ? (await signPaths("materials", [{ path: homework.attachment_path, name: homework.attachment_name ?? undefined }], { download: true }))[0]
    : null;
  return { homework, rows, attachment, roster: roster.filter((s) => s.status === "active") };
}

// ---------------------------------------------------------------------
// Worksheets
// ---------------------------------------------------------------------
export async function getWorksheets(): Promise<(Worksheet & { url: string | null })[]> {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase.from("worksheets").select("*").order("created_at", { ascending: false }).limit(500);
  if (error) fail(error, "worksheets");
  const rows = (data ?? []) as Worksheet[];
  const signed = await signPaths("materials", rows.map((w) => ({ path: w.file_path, name: w.file_name })), { download: true });
  return rows.map((w, i) => ({ ...w, url: signed[i]?.url ?? null }));
}

// ---------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------
export type TestRow = Test & { entered: number; average: number | null };

export async function getTests(): Promise<TestRow[]> {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase
    .from("tests")
    .select("*, test_results(marks, is_absent)")
    .order("test_date", { ascending: false })
    .limit(300);
  if (error) fail(error, "tests");
  return (data ?? []).map((t) => {
    const res = (t.test_results ?? []) as { marks: number | null; is_absent: boolean }[];
    const max = Number(t.max_marks);
    const scored = res.filter((r) => !r.is_absent && r.marks !== null).map((r) => (Number(r.marks) / max) * 100);
    const { test_results: _omit, ...rest } = t as Test & { test_results: unknown };
    void _omit;
    return {
      ...(rest as Test),
      max_marks: max,
      entered: res.length,
      average: scored.length ? Math.round((scored.reduce((a, b) => a + b, 0) / scored.length) * 10) / 10 : null,
    };
  });
}

export async function getTestDetail(id: string) {
  const { supabase } = await requireStaff();
  const { data: t, error } = await supabase.from("tests").select("*").eq("id", id).maybeSingle();
  if (error) fail(error, "test");
  if (!t) return null;
  const test = { ...(t as Test), max_marks: Number(t.max_marks) };
  const [{ data: results, error: rErr }, roster] = await Promise.all([
    supabase.from("test_results").select("*").eq("test_id", id),
    getRoster(true),
  ]);
  if (rErr) fail(rErr, "marks");
  const byStudent = new Map(((results ?? []) as TestResult[]).map((r) => [r.student_id, { ...r, marks: r.marks != null ? Number(r.marks) : null }]));
  const students = roster.filter((s) => (s.status === "active" && targetsStudent(test, s)) || byStudent.has(s.id));
  return { test, students, results: byStudent, roster: roster.filter((s) => s.status === "active") };
}

// ---------------------------------------------------------------------
// Student 360 + reports
// ---------------------------------------------------------------------
export async function getStudentOverview(studentId: string, period: Period) {
  const { supabase } = await requireStaff();
  const { data: student, error } = await supabase.from("students").select("*, schedules(*)").eq("id", studentId).maybeSingle();
  if (error) fail(error, "student");
  if (!student) return null;
  const s = student as Student & { schedules: Schedule[] };

  const [report, loginRes, recentClasses] = await Promise.all([
    buildStudentReport(supabase, { id: s.id, full_name: s.full_name, grade: s.grade, board: s.board, subjects: s.subjects ?? [] }, period),
    supabase.from("profiles").select("id, email, is_active, must_change_password, created_at").eq("student_id", studentId).maybeSingle(),
    supabase
      .from("class_sessions")
      .select("id, start_datetime, end_datetime, subject, status, attendance, topic_covered, cancellation, cancel_reason, is_extra, compensates_session_id")
      .eq("student_id", studentId)
      .lte("start_datetime", new Date().toISOString())
      .order("start_datetime", { ascending: false })
      .limit(40),
  ]);
  return {
    student: s,
    report,
    login: (loginRes.data as Pick<Profile, "id" | "email" | "is_active" | "must_change_password" | "created_at"> | null) ?? null,
    recentClasses: (recentClasses.data ?? []) as {
      id: string;
      start_datetime: string;
      end_datetime: string;
      subject: string | null;
      status: string;
      attendance: string | null;
      topic_covered: string | null;
      cancellation: string | null;
      cancel_reason: string | null;
      is_extra: boolean;
      compensates_session_id: string | null;
    }[],
  };
}

export type ReportOverviewRow = {
  student: RosterStudent;
  attendance: number | null;
  classes: number;
  testAverage: number | null;
  tests: number;
  homeworkDone: number;
  homeworkDue: number;
  hasRemarks: boolean;
};

/** One row per active student for the Reports page (fast, aggregated queries). */
export async function getReportsOverview(period: Period): Promise<ReportOverviewRow[]> {
  const { supabase } = await requireStaff();
  const nowISO = new Date().toISOString();
  const [roster, sessions, results, homework, remarks] = await Promise.all([
    getRoster(),
    supabase
      .from("class_sessions")
      .select("student_id, attendance")
      .gte("start_datetime", period.startISO)
      .lt("start_datetime", period.endISO)
      .lte("start_datetime", nowISO)
      // Teacher-cancelled classes do not count; "count as absent" ones do.
      .or("status.neq.cancelled,cancellation.eq.absent"),
    supabase
      .from("test_results")
      .select("student_id, marks, is_absent, test:tests!inner(max_marks, test_date)")
      .gte("test.test_date", period.start)
      .lte("test.test_date", period.end),
    supabase
      .from("homework")
      .select("grade, board, student_ids, due_at, homework_submissions(student_id)")
      .gte("due_at", period.startISO)
      .lt("due_at", period.endISO),
    supabase.from("report_remarks").select("student_id").eq("period_type", period.type).eq("period_start", period.start),
  ]);
  for (const r of [sessions, results, homework]) if (r.error) fail(r.error, "reports");

  const remarkSet = new Set((remarks.data ?? []).map((r) => r.student_id as string));
  return roster.map((s) => {
    const mine = (sessions.data ?? []).filter((x) => x.student_id === s.id);
    const marked = mine.filter((x) => x.attendance === "present" || x.attendance === "late" || x.attendance === "absent");
    const attended = marked.filter((x) => x.attendance !== "absent").length;
    const res = ((results.data ?? []) as unknown as { student_id: string; marks: number | null; is_absent: boolean; test: { max_marks: number } }[])
      .filter((r) => r.student_id === s.id && !r.is_absent && r.marks !== null)
      .map((r) => (Number(r.marks) / Number(r.test.max_marks)) * 100);
    const hw = ((homework.data ?? []) as { grade: Grade; board: Board | null; student_ids: string[] | null; due_at: string; homework_submissions: { student_id: string }[] }[]).filter((h) =>
      targetsStudent(h, s),
    );
    const due = hw.filter((h) => h.due_at <= nowISO || h.homework_submissions.some((x) => x.student_id === s.id));
    return {
      student: s,
      classes: mine.length,
      attendance: marked.length ? Math.round((attended / marked.length) * 1000) / 10 : null,
      tests: res.length,
      testAverage: res.length ? Math.round((res.reduce((a, b) => a + b, 0) / res.length) * 10) / 10 : null,
      homeworkDue: due.length,
      homeworkDone: due.filter((h) => h.homework_submissions.some((x) => x.student_id === s.id)).length,
      hasRemarks: remarkSet.has(s.id),
    };
  });
}

export async function getStudentReport(studentId: string, period: Period): Promise<StudentReport | null> {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("students").select("id, full_name, grade, board, subjects").eq("id", studentId).maybeSingle();
  if (!data) return null;
  return buildStudentReport(supabase, data as StudentReport["student"], period);
}

// ---------------------------------------------------------------------
// Dashboard extras
// ---------------------------------------------------------------------
export async function getStaffDashboardExtras() {
  const { supabase } = await requireStaff();
  const nowISO = new Date().toISOString();
  const [toReview, recent, unmarked] = await Promise.all([
    supabase.from("homework_submissions").select("id", { count: "exact", head: true }).eq("status", "submitted"),
    supabase
      .from("homework_submissions")
      .select("id, homework_id, submitted_at, status, attempt, student:students(id, full_name, grade), homework:homework(title, subject, due_at)")
      .eq("status", "submitted")
      .order("submitted_at", { ascending: false })
      .limit(6),
    supabase
      .from("class_sessions")
      .select("id", { count: "exact", head: true })
      .is("attendance", null)
      .neq("status", "cancelled")
      .lt("end_datetime", nowISO)
      .gte("start_datetime", new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString()),
  ]);
  return {
    toReview: toReview.count ?? 0,
    unmarkedAttendance: unmarked.count ?? 0,
    recent: (recent.data ?? []) as unknown as {
      id: string;
      homework_id: string;
      submitted_at: string;
      status: string;
      attempt: number;
      student: { id: string; full_name: string; grade: Grade } | null;
      homework: { title: string; subject: string; due_at: string } | null;
    }[],
  };
}

// ---------------------------------------------------------------------
// Users (admin)
// ---------------------------------------------------------------------
export async function getUsersPageData() {
  const { supabase } = await requireAdmin();
  const [profilesRes, studentsRes, auditRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, role, full_name, email, student_id, is_active, must_change_password, password_changed_at, created_at")
      .order("created_at", { ascending: false }),
    supabase.from("students").select("id, full_name, grade, board, status, student_email, student_phone").order("full_name"),
    supabase.from("audit_log").select("id, actor_email, action, target, created_at").order("created_at", { ascending: false }).limit(40),
  ]);
  if (profilesRes.error) fail(profilesRes.error, "users");
  if (studentsRes.error) fail(studentsRes.error, "students");

  const authInfo = new Map<string, { last_sign_in_at: string | null; banned: boolean }>();
  if (isAdminClientConfigured()) {
    try {
      const { data } = await createAdminClient().auth.admin.listUsers({ page: 1, perPage: 1000 });
      for (const u of data?.users ?? []) {
        const bannedUntil = (u as { banned_until?: string | null }).banned_until;
        authInfo.set(u.id, { last_sign_in_at: u.last_sign_in_at ?? null, banned: Boolean(bannedUntil && new Date(bannedUntil) > new Date()) });
      }
    } catch (e) {
      console.error("[users] listUsers failed:", e);
    }
  }

  type StudentRow = { id: string; full_name: string; grade: Grade; board: Board; status: StudentStatus; student_email: string | null; student_phone: string | null };
  const students = (studentsRes.data ?? []) as StudentRow[];
  const byId = new Map(students.map((s) => [s.id, s]));
  const users: ManagedUser[] = ((profilesRes.data ?? []) as Profile[]).map((p) => {
    const s = p.student_id ? byId.get(p.student_id) : undefined;
    return {
      ...p,
      last_sign_in_at: authInfo.get(p.id)?.last_sign_in_at ?? null,
      banned: authInfo.get(p.id)?.banned ?? false,
      student: s ? { id: s.id, full_name: s.full_name, grade: s.grade, board: s.board, status: s.status } : null,
    };
  });
  const linked = new Set(users.map((u) => u.student_id).filter(Boolean));
  return {
    users,
    studentsWithoutLogin: students.filter((s) => !linked.has(s.id)),
    audit: (auditRes.data ?? []) as { id: number; actor_email: string | null; action: string; target: string | null; created_at: string }[],
    configured: isAdminClientConfigured(),
  };
}

/** Past classes (last 14 days) with no attendance yet. */
export async function getUnmarkedClasses(): Promise<SessionWithStudent[]> {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase
    .from("class_sessions")
    .select("*, student:students(id, full_name, grade, board, subjects, city_location, timezone, student_phone, parent_phone, student_email, parent_email, invite_parent, invite_student, gmeet_link)")
    .is("attendance", null)
    .neq("status", "cancelled")
    .lt("end_datetime", new Date().toISOString())
    .gte("start_datetime", new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString())
    .order("start_datetime", { ascending: false })
    .limit(100);
  if (error) fail(error, "classes");
  return (data ?? []) as SessionWithStudent[];
}
