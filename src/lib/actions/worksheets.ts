"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { MATERIAL_MIME_TYPES } from "@/lib/constants";
import { removePaths } from "@/lib/storage";
import type { ActionResult } from "@/lib/types";
import { worksheetSchema, type WorksheetValues } from "@/lib/validation";
import { friendlyError } from "./errors";

export async function createWorksheet(values: WorksheetValues): Promise<ActionResult> {
  const parsed = worksheetSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;
  if (!v.file_path.startsWith("worksheets/")) return { ok: false, error: "Invalid file." };
  if (v.mime_type && !MATERIAL_MIME_TYPES.includes(v.mime_type)) return { ok: false, error: "This file type is not allowed." };

  const { supabase, profile } = await requireStaff();
  const { error } = await supabase.from("worksheets").insert({
    title: v.title,
    subject: v.subject,
    grade: v.grade,
    board: v.board === "all" ? null : v.board,
    description: v.description || null,
    file_path: v.file_path,
    file_name: v.file_name,
    mime_type: v.mime_type || null,
    size_bytes: v.size_bytes,
    excluded_student_ids: Array.from(new Set(v.excluded_student_ids ?? [])),
    created_by: profile.id,
  });
  if (error) {
    await removePaths("materials", [v.file_path]);
    return { ok: false, error: friendlyError(error, "Could not save the worksheet.") };
  }
  revalidatePath("/worksheets");
  revalidatePath("/student/worksheets");
  return { ok: true, message: "Worksheet shared with the class" };
}

export async function deleteWorksheet(id: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("worksheets").select("file_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("worksheets").delete().eq("id", id);
  if (error) return { ok: false, error: friendlyError(error, "Could not delete the worksheet.") };
  if (data?.file_path) await removePaths("materials", [data.file_path as string]);
  revalidatePath("/worksheets");
  revalidatePath("/student/worksheets");
  return { ok: true };
}

/** Hide a worksheet from chosen students of its grade + board (everyone else keeps access). */
export async function updateWorksheetAccess(id: string, excludedStudentIds: string[]): Promise<ActionResult> {
  const parsedId = z.string().uuid().safeParse(id);
  const parsedIds = z.array(z.string().uuid()).max(500).safeParse(excludedStudentIds);
  if (!parsedId.success || !parsedIds.success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const { error } = await supabase
    .from("worksheets")
    .update({ excluded_student_ids: Array.from(new Set(parsedIds.data)) })
    .eq("id", parsedId.data);
  if (error) return { ok: false, error: friendlyError(error, "Could not update who can see this worksheet.") };
  revalidatePath("/worksheets");
  revalidatePath("/student/worksheets");
  return { ok: true, message: parsedIds.data.length ? `Hidden from ${parsedIds.data.length} student${parsedIds.data.length === 1 ? "" : "s"}` : "Visible to the whole class" };
}
