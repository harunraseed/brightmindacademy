"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { APP_TIMEZONE, SESSION_GENERATION_DAYS } from "@/lib/constants";
import { zonedDateTimeToISO } from "@/lib/dates";
import { requireStaff } from "@/lib/auth";
import type { ActionResult, ClassSession, Schedule, SessionStatus, SessionWithStudent, Student } from "@/lib/types";
import { isEmailConfigured } from "@/lib/email/mailer";
import { recipientsFor, sendSessionInvite } from "@/lib/email/invites";
import {
  cancelClassSchema,
  extraClassSchema,
  inviteRecipientsSchema,
  meetLinkSchema,
  type CancelClassValues,
  type ExtraClassValues,
  type InviteRecipients,
} from "@/lib/validation";
import { friendlyError } from "./errors";

const id = z.string().uuid();
const statusSchema = z.enum(["scheduled", "completed", "cancelled", "rescheduled"]);

const STUDENT_FIELDS =
  "id, full_name, grade, board, subjects, city_location, timezone, student_phone, parent_phone, student_email, parent_email, invite_parent, invite_student, gmeet_link";

/** Loads every class that overlaps the given range (used by the calendar). */
export async function getSessionsInRange(
  startISO: string,
  endISO: string,
): Promise<ActionResult<SessionWithStudent[]>> {
  const start = new Date(startISO);
  const end = new Date(endISO);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return { ok: false, error: "Invalid date range." };
  }
  if (end.getTime() - start.getTime() > 100 * 24 * 60 * 60 * 1000) {
    return { ok: false, error: "Date range is too large." };
  }

  const { supabase } = await requireStaff();
  const { data, error } = await supabase
    .from("class_sessions")
    .select(`*, student:students(${STUDENT_FIELDS})`)
    .lt("start_datetime", end.toISOString())
    .gt("end_datetime", start.toISOString())
    .order("start_datetime", { ascending: true });

  if (error) {
    console.error("[calendar] could not load classes:", error);
    return { ok: false, error: friendlyError(error, `Could not load classes (${error.message}).`) };
  }
  return { ok: true, data: (data ?? []) as SessionWithStudent[] };
}

function revalidateSchedule() {
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
}

export async function updateSessionStatus(sessionId: string, status: SessionStatus): Promise<ActionResult> {
  if (!id.safeParse(sessionId).success || !statusSchema.safeParse(status).success) {
    return { ok: false, error: "Invalid request." };
  }
  // Cancelling needs a choice (counted or not), so it goes through cancelSession().
  if (status === "cancelled") return cancelSession({ session_id: sessionId, cancellation: "excluded", reason: "" });

  const { supabase } = await requireStaff();
  const { data: current, error: readError } = await supabase
    .from("class_sessions")
    .select("status, cancellation, attendance")
    .eq("id", sessionId)
    .single();
  if (readError) return { ok: false, error: friendlyError(readError, "Could not find this class.") };

  const update: Record<string, unknown> = { status };
  if (current.status === "cancelled") {
    // Un-cancelling: forget the cancellation and the "absent" it may have added.
    update.cancellation = null;
    update.cancel_reason = null;
    if (current.cancellation === "absent" && current.attendance === "absent") {
      update.attendance = null;
      update.attendance_marked_at = null;
    }
  }
  const { error } = await supabase.from("class_sessions").update(update).eq("id", sessionId);
  if (error) return { ok: false, error: friendlyError(error, "Could not update the class status.") };
  revalidateSchedule();
  return { ok: true };
}

/**
 * Cancels a class.
 * - "excluded": the teacher cancelled it. It is left out of attendance and reports
 *   (add a compensation class to make up for it).
 * - "absent": the student missed it. It counts as an absent class in reports.
 */
export async function cancelSession(values: CancelClassValues): Promise<ActionResult> {
  const parsed = cancelClassSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid request." };
  const v = parsed.data;
  const { supabase } = await requireStaff();
  const now = new Date().toISOString();
  const update: Record<string, unknown> = {
    status: "cancelled",
    cancellation: v.cancellation,
    cancel_reason: v.reason || null,
  };
  if (v.cancellation === "absent") {
    update.attendance = "absent";
    update.attendance_marked_at = now;
  } else {
    update.attendance = null;
    update.attendance_marked_at = null;
  }
  const { error } = await supabase.from("class_sessions").update(update).eq("id", v.session_id);
  if (error) return { ok: false, error: friendlyError(error, "Could not cancel the class.") };
  revalidateSchedule();
  revalidatePath("/attendance");
  revalidatePath("/reports");
  return {
    ok: true,
    message: v.cancellation === "absent" ? "Class cancelled. It counts as absent in reports." : "Class cancelled. It is not counted in reports.",
  };
}

export type CompensationCandidate = { id: string; start_datetime: string; end_datetime: string; subject: string | null; cancel_reason: string | null };

/** Cancelled (not counted) classes of a student from the last 90 days that have no compensation class yet. */
export async function getCompensationCandidates(studentId: string): Promise<ActionResult<CompensationCandidate[]>> {
  if (!id.safeParse(studentId).success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const since = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();
  const [cancelled, taken] = await Promise.all([
    supabase
      .from("class_sessions")
      .select("id, start_datetime, end_datetime, subject, cancel_reason, cancellation")
      .eq("student_id", studentId)
      .eq("status", "cancelled")
      .gte("start_datetime", since)
      .order("start_datetime", { ascending: false }),
    supabase.from("class_sessions").select("compensates_session_id").eq("student_id", studentId).not("compensates_session_id", "is", null),
  ]);
  if (cancelled.error) return { ok: false, error: friendlyError(cancelled.error, "Could not load cancelled classes.") };
  const used = new Set((taken.data ?? []).map((r) => r.compensates_session_id as string));
  return {
    ok: true,
    data: (cancelled.data ?? [])
      .filter((c) => c.cancellation !== "absent" && !used.has(c.id as string))
      .map((c) => ({
        id: c.id as string,
        start_datetime: c.start_datetime as string,
        end_datetime: c.end_datetime as string,
        subject: c.subject as string | null,
        cancel_reason: c.cancel_reason as string | null,
      })),
  };
}

export async function updateSessionTopic(sessionId: string, topic: string): Promise<ActionResult> {
  const parsed = z.string().max(4000, "Notes are too long (max 4000 characters).").safeParse(topic);
  if (!id.safeParse(sessionId).success) return { ok: false, error: "Invalid request." };
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };
  const { supabase } = await requireStaff();
  const { error } = await supabase
    .from("class_sessions")
    .update({ topic_covered: parsed.data.trim() || null })
    .eq("id", sessionId);
  if (error) return { ok: false, error: friendlyError(error, "Could not save the notes.") };
  revalidateSchedule();
  return { ok: true };
}

export async function rescheduleSession(
  sessionId: string,
  startISO: string,
  endISO: string,
): Promise<ActionResult<{ status: SessionStatus }>> {
  const start = new Date(startISO);
  const end = new Date(endISO);
  if (!id.safeParse(sessionId).success || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { ok: false, error: "Invalid date." };
  }
  if (end <= start) return { ok: false, error: "The class must end after it starts." };

  const { supabase } = await requireStaff();
  const { data: current, error: readError } = await supabase
    .from("class_sessions")
    .select("status")
    .eq("id", sessionId)
    .single();
  if (readError) return { ok: false, error: friendlyError(readError, "Could not find this class.") };

  const nextStatus: SessionStatus = current.status === "scheduled" ? "rescheduled" : (current.status as SessionStatus);
  const { error } = await supabase
    .from("class_sessions")
    .update({ start_datetime: start.toISOString(), end_datetime: end.toISOString(), status: nextStatus })
    .eq("id", sessionId);
  if (error) return { ok: false, error: friendlyError(error, "Could not move the class.") };
  revalidateSchedule();
  return { ok: true, data: { status: nextStatus } };
}

export async function createExtraClass(values: ExtraClassValues): Promise<ActionResult> {
  const parsed = extraClassSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;

  const { supabase } = await requireStaff();
  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("full_name, gmeet_link")
    .eq("id", v.student_id)
    .single();
  if (studentError) return { ok: false, error: friendlyError(studentError, "Could not find this student.") };

  let compensates: string | null = null;
  if (v.kind === "compensation") {
    if (!v.compensates_session_id) return { ok: false, error: "Choose the cancelled class this one makes up for." };
    const { data: original } = await supabase
      .from("class_sessions")
      .select("id, student_id, status")
      .eq("id", v.compensates_session_id)
      .maybeSingle();
    if (!original || original.student_id !== v.student_id || original.status !== "cancelled") {
      return { ok: false, error: "The class to make up for must be a cancelled class of the same student." };
    }
    compensates = original.id as string;
  }

  const startISO = zonedDateTimeToISO(v.date, v.start_time, APP_TIMEZONE);
  const endISO = new Date(new Date(startISO).getTime() + v.duration_minutes * 60_000).toISOString();
  const label = v.kind === "compensation" ? "Compensation" : "Extra";

  const { error } = await supabase.from("class_sessions").insert({
    student_id: v.student_id,
    title: v.title?.trim() || `${v.subject} (${label}) - ${student.full_name}`,
    subject: v.subject,
    start_datetime: startISO,
    end_datetime: endISO,
    gmeet_link: student.gmeet_link,
    status: "scheduled",
    is_extra: true,
    compensates_session_id: compensates,
  });
  if (error) return { ok: false, error: friendlyError(error, "Could not add the class.") };
  revalidateSchedule();
  revalidatePath("/attendance");
  return { ok: true, message: v.kind === "compensation" ? "Compensation class added" : "Extra class added" };
}

export async function deleteSession(sessionId: string): Promise<ActionResult> {
  if (!id.safeParse(sessionId).success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const { error } = await supabase.from("class_sessions").delete().eq("id", sessionId);
  if (error) return { ok: false, error: friendlyError(error, "Could not delete the class.") };
  revalidateSchedule();
  return { ok: true };
}

/** Tops up the next 4 weeks of classes for every active student. Safe to run any time. */
export async function refillUpcomingSessions(): Promise<ActionResult<{ created: number }>> {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase.rpc("generate_upcoming_sessions", {
    p_student_id: null,
    p_days: SESSION_GENERATION_DAYS,
    p_tz: APP_TIMEZONE,
  });
  if (error) return { ok: false, error: friendlyError(error, "Could not generate classes.") };
  revalidateSchedule();
  return { ok: true, data: { created: Number(data ?? 0) } };
}

/**
 * Sets the Meet link for one class. With `applyToStudent`, it also becomes the student's
 * default link and is used for all their upcoming classes.
 */
export async function updateSessionMeetLink(
  sessionId: string,
  link: string,
  applyToStudent: boolean,
): Promise<ActionResult<{ link: string }>> {
  if (!id.safeParse(sessionId).success) return { ok: false, error: "Invalid request." };
  const parsed = meetLinkSchema.safeParse(link);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]!.message };

  const { supabase } = await requireStaff();
  const { data: session, error: readError } = await supabase
    .from("class_sessions")
    .select("student_id")
    .eq("id", sessionId)
    .single();
  if (readError) return { ok: false, error: friendlyError(readError, "Could not find this class.") };

  const { error } = await supabase.from("class_sessions").update({ gmeet_link: parsed.data }).eq("id", sessionId);
  if (error) return { ok: false, error: friendlyError(error, "Could not save the link.") };

  if (applyToStudent) {
    const { error: studentError } = await supabase
      .from("students")
      .update({ gmeet_link: parsed.data })
      .eq("id", session.student_id);
    if (studentError) return { ok: false, error: friendlyError(studentError, "Could not update the student's link.") };
    const { error: futureError } = await supabase
      .from("class_sessions")
      .update({ gmeet_link: parsed.data })
      .eq("student_id", session.student_id)
      .gt("start_datetime", new Date().toISOString())
      .in("status", ["scheduled", "rescheduled"]);
    if (futureError) return { ok: false, error: friendlyError(futureError, "Could not update upcoming classes.") };
    revalidatePath("/students");
  }
  revalidateSchedule();
  return { ok: true, data: { link: parsed.data } };
}

/** Emails a calendar invite for one class to the parent / student / any other address. */
export async function emailClassInvite(sessionId: string, recipients: InviteRecipients): Promise<ActionResult> {
  if (!id.safeParse(sessionId).success) return { ok: false, error: "Invalid request." };
  const parsed = inviteRecipientsSchema.safeParse(recipients);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the email addresses." };
  if (!isEmailConfigured()) {
    return { ok: false, error: "Email is not set up yet. Add the SMTP settings from the README, or use 'Open in email app'." };
  }

  const { supabase } = await requireStaff();
  const { data, error } = await supabase
    .from("class_sessions")
    .select("*, student:students(*), schedule:schedules(*)")
    .eq("id", sessionId)
    .single();
  if (error) return { ok: false, error: friendlyError(error, "Could not find this class.") };
  const row = data as ClassSession & { student: Student | null; schedule: Schedule | null };
  if (!row.student) return { ok: false, error: "This class has no student." };

  const to = recipientsFor(row.student, parsed.data.parent, parsed.data.student, parsed.data.others);
  if (!to.length) return { ok: false, error: "Choose at least one person with an email address." };

  try {
    await sendSessionInvite({ session: row, student: row.student, schedule: row.schedule, to });
  } catch (e) {
    console.error("[invites] class invite failed:", e);
    return { ok: false, error: "The email could not be sent. Check the SMTP settings." };
  }
  return { ok: true, message: `Invite sent to ${to.join(", ")}` };
}
