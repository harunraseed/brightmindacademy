import "server-only";
import { friendlyError } from "@/lib/actions/errors";
import { requireStudent } from "@/lib/auth";
import { makePeriod } from "@/lib/periods";
import { buildStudentReport, type StudentReport } from "@/lib/reports/build";
import { signPaths } from "@/lib/storage";
import type {
  Attendance,
  Homework,
  HomeworkState,
  HomeworkSubmission,
  Schedule,
  SessionStatus,
  SignedFile,
  StudentSelf,
  Worksheet,
} from "@/lib/types";

function fail(error: Parameters<typeof friendlyError>[0], what: string): never {
  throw new Error(friendlyError(error, `Could not load ${what}.`));
}

/** The signed-in student's own profile (no fees or private notes). */
export async function getMe() {
  const ctx = await requireStudent();
  const { data, error } = await ctx.supabase.rpc("my_student_profile").maybeSingle();
  if (error) fail(error, "your profile");
  if (!data) throw new Error("Your student record could not be found. Please contact the academy.");
  return { ...ctx, me: data as StudentSelf };
}

export type MyHomework = Homework & {
  state: HomeworkState;
  submission: (HomeworkSubmission & { files?: SignedFile[] }) | null;
  late: boolean;
};

function stateOf(h: Homework, sub: HomeworkSubmission | null): HomeworkState {
  if (sub) return sub.status;
  return new Date(h.due_at) < new Date() ? "overdue" : "pending";
}

export async function getMyHomework(): Promise<MyHomework[]> {
  const { supabase, studentId } = await requireStudent();
  // RLS only returns homework meant for this student, and only their own submission.
  const { data, error } = await supabase
    .from("homework")
    .select("*, homework_submissions(*)")
    .order("due_at", { ascending: false })
    .limit(300);
  if (error) fail(error, "homework");
  return (data ?? []).map((row) => {
    const { homework_submissions, ...h } = row as Homework & { homework_submissions: HomeworkSubmission[] };
    const sub = (homework_submissions ?? []).find((s) => s.student_id === studentId) ?? null;
    return {
      ...h,
      max_score: h.max_score != null ? Number(h.max_score) : null,
      submission: sub ? { ...sub, score: sub.score != null ? Number(sub.score) : null } : null,
      state: stateOf(h, sub),
      late: Boolean(sub && new Date(sub.submitted_at) > new Date(h.due_at)),
    };
  });
}

export async function getMyHomeworkDetail(id: string) {
  const { supabase, studentId } = await requireStudent();
  const { data, error } = await supabase.from("homework").select("*, homework_submissions(*)").eq("id", id).maybeSingle();
  if (error) fail(error, "homework");
  if (!data) return null;
  const { homework_submissions, ...h } = data as Homework & { homework_submissions: HomeworkSubmission[] };
  const sub = (homework_submissions ?? []).find((s) => s.student_id === studentId) ?? null;
  const files = sub ? await signPaths("submissions", sub.file_paths.map((p) => ({ path: p }))) : [];
  const attachment = h.attachment_path
    ? (await signPaths("materials", [{ path: h.attachment_path, name: h.attachment_name ?? undefined }], { download: true }))[0]
    : null;
  const homework: MyHomework = {
    ...h,
    max_score: h.max_score != null ? Number(h.max_score) : null,
    submission: sub ? { ...sub, score: sub.score != null ? Number(sub.score) : null, files } : null,
    state: stateOf(h, sub),
    late: Boolean(sub && new Date(sub.submitted_at) > new Date(h.due_at)),
  };
  return { homework, attachment, studentId };
}

export async function getMyWorksheets(): Promise<(Worksheet & { url: string | null })[]> {
  const { supabase } = await requireStudent();
  const { data, error } = await supabase
    .from("worksheets")
    .select("id, title, description, subject, grade, board, file_path, file_name, mime_type, size_bytes, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) fail(error, "worksheets");
  const rows = (data ?? []) as Worksheet[];
  const signed = await signPaths("materials", rows.map((w) => ({ path: w.file_path, name: w.file_name })), { download: true });
  return rows.map((w, i) => ({ ...w, url: signed[i]?.url ?? null }));
}

export type MyClass = {
  id: string;
  start_datetime: string;
  end_datetime: string;
  subject: string | null;
  status: SessionStatus;
  attendance: Attendance | null;
  topic_covered: string | null;
  gmeet_link: string | null;
  cancellation: "excluded" | "absent" | null;
  is_extra: boolean;
  compensates_session_id: string | null;
};

export async function getMyClasses(fromISO: string, toISO: string): Promise<MyClass[]> {
  const { supabase, studentId } = await requireStudent();
  const { data, error } = await supabase
    .from("class_sessions")
    .select("id, start_datetime, end_datetime, subject, status, attendance, topic_covered, gmeet_link, cancellation, is_extra, compensates_session_id")
    .eq("student_id", studentId)
    .gte("start_datetime", fromISO)
    .lt("start_datetime", toISO)
    .order("start_datetime");
  if (error) fail(error, "classes");
  return (data ?? []) as MyClass[];
}

export async function getMySchedule(): Promise<Schedule[]> {
  const { supabase } = await requireStudent();
  const { data } = await supabase.from("schedules").select("*").eq("is_active", true).order("day_of_week").order("start_time");
  return (data ?? []) as Schedule[];
}

/** Everything the home screen needs, in one go. */
export async function getStudentHome() {
  const { me, supabase } = await getMe();
  const now = new Date();
  const in14 = new Date(now.getTime() + 14 * 24 * 3600 * 1000).toISOString();
  const monthPeriod = makePeriod("month");

  const [upcoming, homework, report, worksheetsRes] = await Promise.all([
    getMyClasses(new Date(now.getTime() - 2 * 3600 * 1000).toISOString(), in14),
    getMyHomework(),
    buildStudentReport(supabase, { id: me.id, full_name: me.full_name, grade: me.grade, board: me.board, subjects: me.subjects ?? [] }, monthPeriod),
    supabase
      .from("worksheets")
      .select("id", { count: "exact", head: true })
      .gte("created_at", new Date(now.getTime() - 14 * 24 * 3600 * 1000).toISOString()),
  ]);
  return {
    me,
    upcoming: upcoming.filter((c) => c.status !== "cancelled" && new Date(c.end_datetime) > now).slice(0, 5),
    homework,
    report,
    newWorksheets: worksheetsRes.count ?? 0,
  };
}

export async function getMyReport(type: "week" | "month", start?: string): Promise<StudentReport> {
  const { me, supabase } = await getMe();
  return buildStudentReport(
    supabase,
    { id: me.id, full_name: me.full_name, grade: me.grade, board: me.board, subjects: me.subjects ?? [] },
    makePeriod(type, start),
  );
}

export type MyResult = {
  test_id: string;
  title: string;
  subject: string;
  date: string;
  marks: number | null;
  max: number;
  percent: number | null;
  absent: boolean;
  remarks: string | null;
};

export async function getMyResults(): Promise<MyResult[]> {
  const { supabase, studentId } = await requireStudent();
  const { data, error } = await supabase
    .from("test_results")
    .select("marks, is_absent, remarks, test:tests!inner(id, title, subject, test_date, max_marks)")
    .eq("student_id", studentId);
  if (error) fail(error, "results");
  type Row = { marks: number | null; is_absent: boolean; remarks: string | null; test: { id: string; title: string; subject: string; test_date: string; max_marks: number } };
  return ((data ?? []) as unknown as Row[])
    .map((r) => {
      const max = Number(r.test.max_marks);
      const marks = r.marks != null ? Number(r.marks) : null;
      return {
        test_id: r.test.id,
        title: r.test.title,
        subject: r.test.subject,
        date: r.test.test_date,
        marks,
        max,
        percent: !r.is_absent && marks !== null ? Math.round((marks / max) * 1000) / 10 : null,
        absent: r.is_absent,
        remarks: r.remarks,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}
