"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import type { ActionResult } from "@/lib/types";
import { marksSchema, testSchema, type MarksValues, type TestInput } from "@/lib/validation";
import { friendlyError } from "./errors";

function revalidate(id?: string) {
  revalidatePath("/tests");
  if (id) revalidatePath(`/tests/${id}`);
  revalidatePath("/reports");
  revalidatePath("/students", "layout");
  revalidatePath("/student", "layout");
}

export async function saveTest(input: TestInput): Promise<ActionResult<{ id: string }>> {
  const parsed = testSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;
  const { supabase, profile } = await requireStaff();
  const row = {
    title: v.title,
    subject: v.subject,
    grade: v.grade,
    board: v.board === "all" ? null : v.board,
    test_date: v.test_date,
    max_marks: v.max_marks,
    description: v.description || null,
    student_ids: Array.from(new Set(v.student_ids)),
  };
  if (v.id) {
    const { data: high } = await supabase
      .from("test_results")
      .select("marks")
      .eq("test_id", v.id)
      .gt("marks", v.max_marks)
      .limit(1);
    if (high?.length) return { ok: false, error: `Some students already have more than ${v.max_marks} marks. Fix their marks first.` };
    const { error } = await supabase.from("tests").update(row).eq("id", v.id);
    if (error) return { ok: false, error: friendlyError(error, "Could not save the test.") };
    revalidate(v.id);
    return { ok: true, data: { id: v.id }, message: "Test updated" };
  }
  const { data, error } = await supabase
    .from("tests")
    .insert({ ...row, created_by: profile.id })
    .select("id")
    .single();
  if (error) return { ok: false, error: friendlyError(error, "Could not save the test.") };
  revalidate();
  return { ok: true, data: { id: data.id as string }, message: "Test created. Now enter the marks." };
}

export async function deleteTest(id: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const { error } = await supabase.from("tests").delete().eq("id", id);
  if (error) return { ok: false, error: friendlyError(error, "Could not delete the test.") };
  revalidate();
  return { ok: true };
}

/** Saves the whole marks sheet. Rows left empty (and not absent) are cleared. */
export async function saveMarks(values: MarksValues): Promise<ActionResult<{ saved: number }>> {
  const parsed = marksSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the marks." };
  const { supabase } = await requireStaff();
  const { data: test, error: testError } = await supabase
    .from("tests")
    .select("id, max_marks")
    .eq("id", parsed.data.test_id)
    .single();
  if (testError) return { ok: false, error: friendlyError(testError, "Could not find this test.") };
  const max = Number(test.max_marks);

  const upserts = [];
  const clear: string[] = [];
  for (const r of parsed.data.rows) {
    const marks = r.marks === "" || r.marks === null ? null : Number(r.marks);
    if (marks !== null && marks > max) return { ok: false, error: `Marks cannot be more than ${max}.` };
    if (!r.is_absent && marks === null) {
      clear.push(r.student_id);
      continue;
    }
    upserts.push({
      test_id: test.id,
      student_id: r.student_id,
      marks: r.is_absent ? null : marks,
      is_absent: r.is_absent,
      remarks: r.remarks || null,
    });
  }
  if (upserts.length) {
    const { error } = await supabase.from("test_results").upsert(upserts, { onConflict: "test_id,student_id" });
    if (error) return { ok: false, error: friendlyError(error, "Could not save the marks.") };
  }
  if (clear.length) {
    const { error } = await supabase.from("test_results").delete().eq("test_id", test.id).in("student_id", clear);
    if (error) return { ok: false, error: friendlyError(error, "Could not save the marks.") };
  }
  revalidate(test.id as string);
  return { ok: true, data: { saved: upserts.length }, message: `Marks saved for ${upserts.length} student${upserts.length === 1 ? "" : "s"}` };
}
