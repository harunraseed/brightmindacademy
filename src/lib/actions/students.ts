"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { APP_TIMEZONE } from "@/lib/constants";
import { isEmailConfigured } from "@/lib/email/mailer";
import { sendScheduleInvites } from "@/lib/email/invites";
import { requireStaff } from "@/lib/auth";
import { createAdminClient, isAdminClientConfigured } from "@/lib/supabase/admin";
import type { ActionResult, Schedule, Student } from "@/lib/types";
import { studentFormSchema, type StudentFormInput } from "@/lib/validation";
import { friendlyError } from "./errors";

type StudentWithSchedules = Student & { schedules: Schedule[] };

function revalidateAll() {
  revalidatePath("/students", "layout");
  revalidatePath("/users");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  revalidatePath("/fees");
}

async function loadStudent(supabase: Awaited<ReturnType<typeof requireStaff>>["supabase"], id: string) {
  const { data } = await supabase.from("students").select("*, schedules(*)").eq("id", id).maybeSingle();
  return (data as StudentWithSchedules | null) ?? null;
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export async function saveStudent(input: StudentFormInput): Promise<ActionResult<{ id: string }>> {
  const parsed = studentFormSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue ? `${issue.path.join(" ")}: ${issue.message}` : "Please check the form." };
  }
  const { schedules, ...student } = parsed.data;

  // Two weekly slots on the same day and time would double-book the student.
  const keys = schedules.map((s) => `${s.day_of_week}-${s.start_time.slice(0, 5)}`);
  if (new Set(keys).size !== keys.length) {
    return { ok: false, error: "Two weekly slots have the same day and time." };
  }

  const { supabase } = await requireStaff();
  const previous = student.id ? await loadStudent(supabase, student.id) : null;

  const { data, error } = await supabase.rpc("save_student_with_schedules", {
    p_student: { ...student, id: student.id || null, subjects: Array.from(new Set(student.subjects)) },
    p_schedules: schedules.map((s) => ({ ...s, id: s.id || null, is_active: true })),
    p_tz: APP_TIMEZONE,
  });
  if (error) return { ok: false, error: friendlyError(error, "Could not save the student.") };
  const id = data as string;
  revalidateAll();

  const message = student.id ? "Student updated" : "Student added";
  const wantsInvite = student.invite_parent || student.invite_student;
  const hadInvite = Boolean(previous?.invite_parent || previous?.invite_student);
  if (!wantsInvite && !hadInvite) return { ok: true, data: { id }, message };

  if (!isEmailConfigured()) {
    return {
      ok: true,
      data: { id },
      message,
      warning: "Calendar invite not sent: email is not set up yet. Add the SMTP settings from the README.",
    };
  }

  // Saving worked. Email problems only show a warning; they never undo the save.
  try {
    const saved = await loadStudent(supabase, id);
    if (!saved) return { ok: true, data: { id }, message };
    const result = await sendScheduleInvites({
      student: saved,
      slots: saved.schedules.filter((s) => s.is_active),
      previous: previous ? { student: previous, slots: previous.schedules.filter((s) => s.is_active) } : null,
    });
    if (result.unchanged) return { ok: true, data: { id }, message: `${message}. Schedule unchanged, no new invite sent.` };
    const parts = [];
    if (result.sent) parts.push(`${plural(result.sent, "calendar invite")} sent to ${result.recipients.join(", ")}`);
    if (result.cancelled) parts.push(`${plural(result.cancelled, "old series")} cancelled`);
    return { ok: true, data: { id }, message: parts.length ? `${message}. ${parts.join(", ")}.` : message };
  } catch (e) {
    console.error("[invites] schedule invite failed:", e);
    return {
      ok: true,
      data: { id },
      message,
      warning: "Saved, but the calendar invite could not be sent. Check the SMTP settings and try saving again.",
    };
  }
}

export async function deleteStudent(studentId: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(studentId).success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const previous = await loadStudent(supabase, studentId);
  const { data: login } = await supabase.from("profiles").select("id").eq("student_id", studentId).maybeSingle();

  const { error } = await supabase.from("students").delete().eq("id", studentId);
  if (error) return { ok: false, error: friendlyError(error, "Could not delete the student.") };
  revalidateAll();

  // Their login has nothing left to show, so remove it too.
  if (login?.id && isAdminClientConfigured()) {
    try {
      await createAdminClient().auth.admin.deleteUser(login.id as string);
    } catch (e) {
      console.error("[students] could not remove login:", e);
    }
  }

  // If invites were sent before, cancel them in the family's calendar.
  if (previous && (previous.invite_parent || previous.invite_student) && isEmailConfigured()) {
    try {
      await sendScheduleInvites({
        student: { ...previous, status: "completed", invite_parent: false, invite_student: false },
        slots: [],
        previous: { student: previous, slots: previous.schedules.filter((s) => s.is_active) },
      });
    } catch (e) {
      console.error("[invites] cancel on delete failed:", e);
      return { ok: true, warning: "Student deleted, but the calendar cancellation email could not be sent." };
    }
  }
  return { ok: true };
}
