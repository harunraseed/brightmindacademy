"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff, requireStudent } from "@/lib/auth";
import { APP_TIMEZONE } from "@/lib/constants";
import { zonedDateTimeToISO } from "@/lib/dates";
import { removePaths } from "@/lib/storage";
import type { ActionResult } from "@/lib/types";
import { homeworkSchema, reviewSchema, submitHomeworkSchema, type HomeworkInput, type ReviewValues } from "@/lib/validation";
import { friendlyError } from "./errors";

function revalidateHomework(id?: string) {
  revalidatePath("/homework");
  if (id) revalidatePath(`/homework/${id}`);
  revalidatePath("/dashboard");
  revalidatePath("/student", "layout");
}

const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Please check the form.";

/** Create or edit homework (teacher). */
export async function saveHomework(input: HomeworkInput): Promise<ActionResult<{ id: string }>> {
  const parsed = homeworkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const v = parsed.data;
  if (v.attachment_path && !v.attachment_path.startsWith("homework/")) return { ok: false, error: "Invalid attachment." };

  const { supabase, profile } = await requireStaff();
  const previous = v.id
    ? (await supabase.from("homework").select("attachment_path").eq("id", v.id).maybeSingle()).data
    : null;

  const row: Record<string, unknown> = {
    title: v.title,
    subject: v.subject,
    grade: v.grade,
    board: v.board === "all" ? null : v.board,
    student_ids: v.assign_to === "students" ? Array.from(new Set(v.student_ids)) : null,
    due_at: zonedDateTimeToISO(v.due_date, v.due_time, APP_TIMEZONE),
    instructions: v.instructions || null,
    max_score: v.max_score === "" || v.max_score === undefined || v.max_score === 0 ? null : v.max_score,
  };
  if (v.attachment_path) {
    row.attachment_path = v.attachment_path;
    row.attachment_name = v.attachment_name || v.attachment_path.split("/").pop();
  } else if (v.remove_attachment) {
    row.attachment_path = null;
    row.attachment_name = null;
  }

  let id = v.id || "";
  if (id) {
    const { error } = await supabase.from("homework").update(row).eq("id", id);
    if (error) return { ok: false, error: friendlyError(error, "Could not save the homework.") };
  } else {
    const { data, error } = await supabase
      .from("homework")
      .insert({ ...row, created_by: profile.id })
      .select("id")
      .single();
    if (error) return { ok: false, error: friendlyError(error, "Could not save the homework.") };
    id = data.id as string;
  }

  const oldPath = previous?.attachment_path as string | null | undefined;
  if (oldPath && (v.remove_attachment || (v.attachment_path && v.attachment_path !== oldPath))) {
    await removePaths("materials", [oldPath]);
  }
  revalidateHomework(id);
  return { ok: true, data: { id }, message: v.id ? "Homework updated" : "Homework posted" };
}

export async function deleteHomework(homeworkId: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(homeworkId).success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const [{ data: hw }, { data: subs }] = await Promise.all([
    supabase.from("homework").select("attachment_path").eq("id", homeworkId).maybeSingle(),
    supabase.from("homework_submissions").select("file_paths").eq("homework_id", homeworkId),
  ]);
  const { error } = await supabase.from("homework").delete().eq("id", homeworkId);
  if (error) return { ok: false, error: friendlyError(error, "Could not delete the homework.") };
  if (hw?.attachment_path) await removePaths("materials", [hw.attachment_path as string]);
  const files = (subs ?? []).flatMap((s) => (s.file_paths as string[]) ?? []);
  if (files.length) await removePaths("submissions", files);
  revalidateHomework();
  return { ok: true };
}

/** Teacher review: approve, ask to redo, or reject, with an optional comment and score. */
export async function reviewSubmission(values: ReviewValues): Promise<ActionResult> {
  const parsed = reviewSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const v = parsed.data;
  if ((v.status === "needs_revision" || v.status === "rejected") && !v.comment) {
    return { ok: false, error: "Add a short comment so the student knows what to fix." };
  }
  const { supabase, profile } = await requireStaff();
  const { data, error } = await supabase
    .from("homework_submissions")
    .update({
      status: v.status,
      teacher_comment: v.comment || null,
      score: v.score === "" || v.score === undefined ? null : v.score,
      reviewed_at: new Date().toISOString(),
      reviewed_by: profile.id,
    })
    .eq("id", v.submission_id)
    .select("homework_id")
    .single();
  if (error) return { ok: false, error: friendlyError(error, "Could not save the review.") };
  revalidateHomework(data.homework_id as string);
  const label = { approved: "Approved", needs_revision: "Sent back for redo", rejected: "Marked as not approved" }[v.status];
  return { ok: true, message: label };
}

/** Student hands in (or re-submits) homework. Photos are uploaded to storage first, from the browser. */
export async function submitHomework(input: { homework_id: string; files: string[]; note?: string }): Promise<ActionResult> {
  const parsed = submitHomeworkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const { supabase, studentId } = await requireStudent();
  const prefix = `${studentId}/${parsed.data.homework_id}/`;
  if (!parsed.data.files.every((f) => f.startsWith(prefix))) return { ok: false, error: "Invalid file." };

  const { data, error } = await supabase.rpc("submit_homework", {
    p_homework_id: parsed.data.homework_id,
    p_files: parsed.data.files,
    p_note: parsed.data.note || null,
  });
  if (error) {
    const msg = /already approved/i.test(error.message)
      ? "This homework is already approved."
      : /not assigned/i.test(error.message)
        ? "This homework is not assigned to you."
        : friendlyError(error, "Could not submit. Please try again.");
    return { ok: false, error: msg };
  }
  // Remove photos from the previous attempt that are no longer used.
  const old = ((data as string[] | null) ?? []).filter((p) => p.startsWith(prefix) && !parsed.data.files.includes(p));
  if (old.length) await removePaths("submissions", old);
  revalidatePath("/student", "layout");
  revalidatePath(`/homework/${parsed.data.homework_id}`);
  return { ok: true, message: "Homework submitted. Your teacher will review it soon." };
}
