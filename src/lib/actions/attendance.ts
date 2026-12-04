"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import type { ActionResult, Attendance } from "@/lib/types";
import { attendanceSchema } from "@/lib/validation";
import { friendlyError } from "./errors";

function revalidate() {
  revalidatePath("/attendance");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  revalidatePath("/students", "layout");
}

/** Present / late also marks a scheduled class as completed. Absent / excused leave the class status alone. */
export async function markAttendance(sessionId: string, attendance: Attendance | null, note?: string): Promise<ActionResult> {
  const parsed = attendanceSchema.safeParse({ session_id: sessionId, attendance, note });
  if (!parsed.success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();

  const { data: current, error: readError } = await supabase
    .from("class_sessions")
    .select("status")
    .eq("id", sessionId)
    .single();
  if (readError) return { ok: false, error: friendlyError(readError, "Could not find this class.") };
  if (current.status === "cancelled" && attendance) {
    return { ok: false, error: "This class is cancelled. Change its status first." };
  }

  const update: Record<string, unknown> = {
    attendance: parsed.data.attendance,
    attendance_marked_at: parsed.data.attendance ? new Date().toISOString() : null,
  };
  if (note !== undefined) update.attendance_note = parsed.data.note || null;
  if ((attendance === "present" || attendance === "late") && (current.status === "scheduled" || current.status === "rescheduled")) {
    update.status = "completed";
  }
  const { error } = await supabase.from("class_sessions").update(update).eq("id", sessionId);
  if (error) return { ok: false, error: friendlyError(error, "Could not save attendance.") };
  revalidate();
  return { ok: true };
}

/** Marks every listed class (that has no attendance yet) as present. */
export async function markAllPresent(sessionIds: string[]): Promise<ActionResult<{ count: number }>> {
  const ids = z.array(z.string().uuid()).min(1).max(200).safeParse(sessionIds);
  if (!ids.success) return { ok: false, error: "Nothing to mark." };
  const { supabase } = await requireStaff();
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from("class_sessions")
    .update({ attendance: "present", attendance_marked_at: now })
    .in("id", ids.data)
    .is("attendance", null)
    .neq("status", "cancelled")
    .select("id");
  if (error) return { ok: false, error: friendlyError(error, "Could not save attendance.") };
  await supabase
    .from("class_sessions")
    .update({ status: "completed" })
    .in("id", ids.data)
    .eq("attendance", "present")
    .in("status", ["scheduled", "rescheduled"]);
  revalidate();
  return { ok: true, data: { count: data?.length ?? 0 } };
}
