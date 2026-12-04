"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { getAuth, requireStaff } from "@/lib/auth";
import { APP_NAME } from "@/lib/constants";
import { isEmailConfigured, sendMail } from "@/lib/email/mailer";
import { brandedEmail, plainText } from "@/lib/email/templates";
import { buildReportShareMessage, buildWhatsAppUrl } from "@/lib/format";
import { loadReportForViewer } from "@/lib/reports/load";
import { renderReportPdf, reportFileName } from "@/lib/reports/pdf";
import { createShareToken, isShareConfigured } from "@/lib/reports/share-token";
import { siteUrl } from "@/lib/site-url";
import type { ActionResult, PeriodType } from "@/lib/types";
import { periodSchema, remarksSchema, type RemarksValues } from "@/lib/validation";
import { friendlyError } from "./errors";

const target = z.object({ student_id: z.string().uuid(), type: z.enum(["week", "month"]), start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

export async function saveRemarks(values: RemarksValues): Promise<ActionResult> {
  const parsed = remarksSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the remarks." };
  const v = parsed.data;
  const { supabase, profile } = await requireStaff();
  const { error } = await supabase.from("report_remarks").upsert(
    {
      student_id: v.student_id,
      period_type: v.period_type,
      period_start: v.period_start,
      summary: v.summary || null,
      strengths: v.strengths || null,
      improvements: v.improvements || null,
      updated_by: profile.id,
    },
    { onConflict: "student_id,period_type,period_start" },
  );
  if (error) return { ok: false, error: friendlyError(error, "Could not save the remarks.") };
  revalidatePath("/reports");
  revalidatePath(`/students/${v.student_id}`);
  return { ok: true, message: "Remarks saved" };
}

async function shareUrl(studentId: string, type: PeriodType, start: string) {
  const token = createShareToken(studentId, type, start);
  return `${await siteUrl()}/share/report?t=${encodeURIComponent(token)}`;
}

/** A 7-day link to the PDF (for WhatsApp). Staff: any student. Students: their own. */
export async function createReportShareLink(input: {
  student_id: string;
  type: PeriodType;
  start: string;
}): Promise<ActionResult<{ url: string; message: string; whatsappParent: string | null; whatsappStudent: string | null }>> {
  const parsed = target.safeParse(input);
  if (!parsed.success || !periodSchema.safeParse({ type: input.type, start: input.start }).success) {
    return { ok: false, error: "Invalid request." };
  }
  if (!isShareConfigured()) return { ok: false, error: "Sharing is not set up. Add SUPABASE_SERVICE_ROLE_KEY (see README)." };
  const access = await loadReportForViewer(parsed.data.student_id, parsed.data.type, parsed.data.start);
  if (!access.ok) return { ok: false, error: access.error };
  const { report } = access;
  const url = await shareUrl(report.student.id, report.period.type, report.period.start);
  const message = buildReportShareMessage({
    studentName: report.student.full_name,
    periodLabel: report.period.label,
    periodType: report.period.type,
    link: url,
  });

  let whatsappParent: string | null = null;
  let whatsappStudent: string | null = null;
  if (access.viewer === "staff") {
    const { supabase, user } = await getAuth();
    const { data } = await supabase.from("students").select("parent_phone, student_phone").eq("id", report.student.id).maybeSingle();
    whatsappParent = buildWhatsAppUrl(data?.parent_phone, message);
    whatsappStudent = buildWhatsAppUrl(data?.student_phone, message);
    if (user) await logAudit({ id: user.id, email: user.email }, "report.share_link", report.student.id, { period: report.period.start, type: report.period.type });
  }
  return { ok: true, data: { url, message, whatsappParent, whatsappStudent } };
}

/** Emails the PDF to the parent and/or student (and any extra addresses). */
export async function emailReport(input: {
  student_id: string;
  type: PeriodType;
  start: string;
  parent: boolean;
  student: boolean;
  others: string[];
}): Promise<ActionResult> {
  const parsed = target
    .extend({
      parent: z.boolean(),
      student: z.boolean(),
      others: z.array(z.string().trim().toLowerCase().email("One of the extra emails is not valid")).max(5),
    })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid request." };
  if (!isEmailConfigured()) return { ok: false, error: "Email is not set up yet. Add the SMTP settings from the README." };

  const { supabase, user } = await requireStaff();
  const { data: contact } = await supabase
    .from("students")
    .select("parent_email, student_email")
    .eq("id", parsed.data.student_id)
    .maybeSingle();
  const to = new Set<string>(parsed.data.others);
  if (parsed.data.parent && contact?.parent_email) to.add(contact.parent_email);
  if (parsed.data.student && contact?.student_email) to.add(contact.student_email);
  if (!to.size) return { ok: false, error: "No email address to send to. Add the parent's email on the student's profile." };

  const access = await loadReportForViewer(parsed.data.student_id, parsed.data.type, parsed.data.start);
  if (!access.ok) return { ok: false, error: access.error };
  const { report } = access;

  try {
    const pdf = await renderReportPdf(report);
    const kind = report.period.type === "week" ? "weekly" : "monthly";
    const content = {
      title: `${report.student.full_name}'s ${kind} progress report`,
      paragraphs: [
        "Hello,",
        `Please find attached the ${kind} progress report of ${report.student.full_name} for ${report.period.label}.`,
        "It covers attendance, homework, test results and the teacher's remarks. Reply to this email if you have any questions.",
      ],
      details: [
        { label: "Attendance", value: report.attendance.percent === null ? "-" : `${Math.round(report.attendance.percent)}%` },
        { label: "Homework done", value: report.homework.completionPercent === null ? "-" : `${Math.round(report.homework.completionPercent)}%` },
        { label: "Test average", value: report.tests.averagePercent === null ? "-" : `${Math.round(report.tests.averagePercent)}%` },
        { label: "Overall", value: report.overall.band },
      ],
    };
    await sendMail({
      to: [...to],
      subject: `${report.student.full_name}: ${kind} report (${report.period.label}) - ${APP_NAME}`,
      html: brandedEmail({ preheader: `${kind} progress report for ${report.period.label}`, ...content }),
      text: plainText(content),
      attachments: [{ filename: reportFileName(report), content: pdf, contentType: "application/pdf" }],
    });
  } catch (e) {
    console.error("[report] email failed:", e);
    return { ok: false, error: "Could not send the email. Check the SMTP settings and try again." };
  }
  await logAudit({ id: user.id, email: user.email }, "report.emailed", report.student.id, { to: [...to], period: report.period.start, type: report.period.type });
  return { ok: true, message: `Report emailed to ${[...to].join(", ")}` };
}
