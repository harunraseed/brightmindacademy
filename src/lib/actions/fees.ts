"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { APP_TIMEZONE } from "@/lib/constants";
import { currentMonthStart, isPastMonth, normalizeMonth, todayISODate } from "@/lib/dates";
import { deriveFeeStatus } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import type { ActionResult, FeeStatus } from "@/lib/types";
import { createBillsSchema, paymentSchema, type CreateBillsValues, type PaymentValues } from "@/lib/validation";
import { friendlyError } from "./errors";

const id = z.string().uuid();

function revalidateFees() {
  revalidatePath("/fees");
  revalidatePath("/dashboard");
  revalidatePath("/students");
}

export async function generateMonthlyFees(month: string): Promise<ActionResult<{ created: number }>> {
  const monthStart = normalizeMonth(month);
  if (!monthStart) return { ok: false, error: "Pick a valid month." };
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc("generate_monthly_fees", { p_month: monthStart, p_tz: APP_TIMEZONE });
  if (error) return { ok: false, error: friendlyError(error, "Could not generate fees.") };
  revalidateFees();
  return { ok: true, data: { created: Number(data ?? 0) } };
}

/**
 * Creates one "Pending" bill per chosen student for a month, with the amounts shown in the
 * Create bills dialog. Students who already have a bill for that month are skipped.
 */
export async function createFeeBills(values: CreateBillsValues): Promise<ActionResult<{ created: number; overdue: number }>> {
  const parsed = createBillsSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the list." };
  const v = parsed.data;

  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("fee_records")
    .upsert(
      v.items.map((i) => ({ student_id: i.student_id, billing_month: v.month, amount_due: i.amount_due, amount_paid: 0, status: "pending" })),
      { onConflict: "student_id,billing_month", ignoreDuplicates: true },
    )
    .select("id");
  if (error) return { ok: false, error: friendlyError(error, "Could not create the bills.") };

  let overdue = 0;
  if (v.mark_overdue) {
    const { data: updated, error: overdueError } = await supabase
      .from("fee_records")
      .update({ status: "overdue" })
      .lt("billing_month", currentMonthStart(APP_TIMEZONE))
      .in("status", ["pending", "partial"])
      .select("id");
    if (overdueError) return { ok: false, error: friendlyError(overdueError, "Bills created, but could not mark overdue ones.") };
    overdue = updated?.length ?? 0;
  }

  revalidateFees();
  return { ok: true, data: { created: data?.length ?? 0, overdue } };
}

export async function markFeePaid(feeId: string, method?: string): Promise<ActionResult> {
  if (!id.safeParse(feeId).success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireAdmin();
  const { data: fee, error: readError } = await supabase
    .from("fee_records")
    .select("amount_due, payment_method")
    .eq("id", feeId)
    .single();
  if (readError) return { ok: false, error: friendlyError(readError, "Could not find this fee record.") };

  const paymentMethod = method && ["UPI", "Bank Transfer", "Cash"].includes(method) ? method : (fee.payment_method ?? "UPI");
  const { error } = await supabase
    .from("fee_records")
    .update({
      amount_paid: fee.amount_due,
      status: "paid",
      paid_date: todayISODate(APP_TIMEZONE),
      payment_method: paymentMethod,
    })
    .eq("id", feeId);
  if (error) return { ok: false, error: friendlyError(error, "Could not mark as paid.") };
  revalidateFees();
  return { ok: true };
}

export async function recordPayment(values: PaymentValues): Promise<ActionResult> {
  const parsed = paymentSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;

  const { supabase } = await requireAdmin();
  const { data: fee, error: readError } = await supabase
    .from("fee_records")
    .select("billing_month")
    .eq("id", v.id)
    .single();
  if (readError) return { ok: false, error: friendlyError(readError, "Could not find this fee record.") };

  const status: FeeStatus =
    v.status === "auto" ? deriveFeeStatus(v.amount_due, v.amount_paid, isPastMonth(fee.billing_month)) : v.status;

  const { error } = await supabase
    .from("fee_records")
    .update({
      amount_due: v.amount_due,
      amount_paid: v.amount_paid,
      paid_date: v.amount_paid > 0 ? v.paid_date || todayISODate(APP_TIMEZONE) : null,
      payment_method: v.amount_paid > 0 ? v.payment_method : null,
      status,
    })
    .eq("id", v.id);
  if (error) return { ok: false, error: friendlyError(error, "Could not save the payment.") };
  revalidateFees();
  return { ok: true };
}

export async function updateFeeStatus(feeId: string, status: FeeStatus): Promise<ActionResult> {
  if (!id.safeParse(feeId).success) return { ok: false, error: "Invalid request." };
  if (!z.enum(["paid", "pending", "partial", "overdue"]).safeParse(status).success) {
    return { ok: false, error: "Invalid status." };
  }
  if (status === "paid") return markFeePaid(feeId);
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("fee_records").update({ status }).eq("id", feeId);
  if (error) return { ok: false, error: friendlyError(error, "Could not update the status.") };
  revalidateFees();
  return { ok: true };
}

export async function deleteFeeRecord(feeId: string): Promise<ActionResult> {
  if (!id.safeParse(feeId).success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("fee_records").delete().eq("id", feeId);
  if (error) return { ok: false, error: friendlyError(error, "Could not delete the fee record.") };
  revalidateFees();
  return { ok: true };
}
