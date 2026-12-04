import "server-only";
import { getAuth, isStaffRole } from "@/lib/auth";
import { makePeriod } from "@/lib/periods";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PeriodType } from "@/lib/types";
import { buildStudentReport, loadReportStudent, type ReportStudent, type StudentReport } from "./build";

export type ReportAccess =
  | { ok: true; report: StudentReport; viewer: "staff" | "student" }
  | { ok: false; status: 401 | 403 | 404; error: string };

/**
 * Builds a report for whoever is signed in: staff may open any student,
 * a student only their own. All reads use the viewer's own session (RLS).
 */
export async function loadReportForViewer(studentId: string, type: PeriodType, start?: string): Promise<ReportAccess> {
  const { supabase, user, profile } = await getAuth();
  if (!user || !profile || !profile.is_active) return { ok: false, status: 401, error: "Please sign in." };
  const period = makePeriod(type, start);

  if (isStaffRole(profile.role)) {
    const student = await loadReportStudent(supabase, studentId);
    if (!student) return { ok: false, status: 404, error: "Student not found." };
    return { ok: true, viewer: "staff", report: await buildStudentReport(supabase, student, period) };
  }

  if (profile.role === "student" && profile.student_id === studentId) {
    const { data } = await supabase.rpc("my_student_profile").maybeSingle();
    if (!data) return { ok: false, status: 404, error: "Student not found." };
    const s = data as ReportStudent;
    return {
      ok: true,
      viewer: "student",
      report: await buildStudentReport(supabase, { id: s.id, full_name: s.full_name, grade: s.grade, board: s.board, subjects: s.subjects ?? [] }, period),
    };
  }
  return { ok: false, status: 403, error: "You cannot open this report." };
}

/** For a verified share link only (no signed-in user): reads with the service role. */
export async function loadReportForShare(studentId: string, type: PeriodType, start: string): Promise<StudentReport | null> {
  const admin = createAdminClient();
  const student = await loadReportStudent(admin, studentId);
  if (!student) return null;
  return buildStudentReport(admin, student, makePeriod(type, start));
}
