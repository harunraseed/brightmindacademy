"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { APP_NAME } from "@/lib/constants";
import { isEmailConfigured, sendMail } from "@/lib/email/mailer";
import { brandedEmail, plainText } from "@/lib/email/templates";
import { siteUrl } from "@/lib/site-url";
import { createAdminClient, isAdminClientConfigured } from "@/lib/supabase/admin";
import type { ActionResult, Role } from "@/lib/types";
import {
  createStaffSchema,
  createStudentLoginSchema,
  passwordSchema,
  type CreateStaffValues,
  type CreateStudentLoginValues,
} from "@/lib/validation";

export type Credential = { name: string; email: string; password: string; emailed: boolean; phone?: string | null };

const NOT_CONFIGURED = "User management needs SUPABASE_SERVICE_ROLE_KEY in your environment (see README).";
const uuid = z.string().uuid();

/** Readable temporary password, e.g. "BM-k7Qp-x3Rt" (no 0/O/1/l mix-ups). */
async function makeTempPassword(): Promise<string> {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  const all = letters + digits;
  const pick = (set: string) => set[randomInt(set.length)]!;
  for (;;) {
    const chars = Array.from({ length: 8 }, () => pick(all));
    const pw = `BM-${chars.slice(0, 4).join("")}-${chars.slice(4).join("")}`;
    if (/\d/.test(pw.slice(3)) && /[A-Za-z]/.test(pw.slice(3))) return pw;
  }
}

export async function generatePassword(): Promise<string> {
  await requireAdmin();
  return makeTempPassword();
}

function revalidateUsers() {
  revalidatePath("/users");
  revalidatePath("/students", "layout");
}

function authError(message: string | undefined): string {
  if (!message) return "Could not complete this. Please try again.";
  if (/already (been )?registered|already exists/i.test(message)) return "An account with this email already exists.";
  if (/password/i.test(message)) return "This password is not accepted. Try a longer one.";
  return "Could not complete this. Please try again.";
}

async function sendWelcomeEmail(opts: { email: string; name: string; password: string; role: Role }) {
  if (!isEmailConfigured()) return false;
  try {
    const url = `${await siteUrl()}/login`;
    const content = {
      title: `Welcome to ${APP_NAME}`,
      paragraphs: [
        `Hello ${opts.name.split(" ")[0]},`,
        opts.role === "student"
          ? "Your student account is ready. You can see your homework, worksheets, attendance, test results and progress reports."
          : "Your teacher account is ready.",
        "Sign in with the details below. You will be asked to choose your own password the first time.",
      ],
      details: [
        { label: "Email", value: opts.email },
        { label: "Temporary password", value: opts.password },
      ],
      button: { label: "Sign in", url },
      footnote: "Keep this email private. If you did not expect it, please contact the academy.",
    };
    await sendMail({
      to: [opts.email],
      subject: `Your ${APP_NAME} login`,
      html: brandedEmail({ preheader: "Your login details", ...content }),
      text: plainText(content),
    });
    return true;
  } catch (e) {
    console.error("[users] welcome email failed:", e);
    return false;
  }
}

/** Creates the auth user + profile. Rolls the auth user back if the profile step fails. */
async function createAccount(opts: {
  email: string;
  password: string;
  role: Role;
  fullName: string;
  studentId?: string | null;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: opts.email,
    password: opts.password,
    email_confirm: true,
    app_metadata: { role: opts.role },
    user_metadata: { full_name: opts.fullName },
  });
  if (error || !data.user) return { ok: false, error: authError(error?.message) };

  const { error: profileError } = await admin.from("profiles").upsert({
    id: data.user.id,
    role: opts.role,
    full_name: opts.fullName,
    email: opts.email,
    student_id: opts.studentId ?? null,
    is_active: true,
    must_change_password: true,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return {
      ok: false,
      error: profileError.code === "23505" ? "This student already has a login." : "Could not save the account. Please try again.",
    };
  }
  return { ok: true, id: data.user.id };
}

export async function createStaffUser(values: CreateStaffValues): Promise<ActionResult<Credential>> {
  const { user } = await requireAdmin();
  if (!isAdminClientConfigured()) return { ok: false, error: NOT_CONFIGURED };
  const parsed = createStaffSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;

  const res = await createAccount({ email: v.email, password: v.password, role: v.role, fullName: v.full_name });
  if (!res.ok) return res;
  const emailed = v.send_email ? await sendWelcomeEmail({ email: v.email, name: v.full_name, password: v.password, role: v.role }) : false;
  await logAudit({ id: user.id, email: user.email }, "user.created", v.email, { role: v.role });
  revalidateUsers();
  return { ok: true, data: { name: v.full_name, email: v.email, password: v.password, emailed }, message: "Account created" };
}

export async function createStudentLogin(values: CreateStudentLoginValues): Promise<ActionResult<Credential>> {
  const { supabase, user } = await requireAdmin();
  if (!isAdminClientConfigured()) return { ok: false, error: NOT_CONFIGURED };
  const parsed = createStudentLoginSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const v = parsed.data;

  const { data: student } = await supabase
    .from("students")
    .select("id, full_name, student_email, student_phone")
    .eq("id", v.student_id)
    .maybeSingle();
  if (!student) return { ok: false, error: "Student not found." };
  const { data: existing } = await supabase.from("profiles").select("id").eq("student_id", v.student_id).maybeSingle();
  if (existing) return { ok: false, error: `${student.full_name} already has a login.` };

  const res = await createAccount({ email: v.email, password: v.password, role: "student", fullName: student.full_name, studentId: student.id });
  if (!res.ok) return res;
  // Keep the student's email on their record in step with their login.
  if (!student.student_email) await supabase.from("students").update({ student_email: v.email }).eq("id", student.id);

  const emailed = v.send_email ? await sendWelcomeEmail({ email: v.email, name: student.full_name, password: v.password, role: "student" }) : false;
  await logAudit({ id: user.id, email: user.email }, "student_login.created", v.email, { student_id: student.id });
  revalidateUsers();
  return {
    ok: true,
    data: { name: student.full_name, email: v.email, password: v.password, emailed, phone: student.student_phone },
    message: "Student login created",
  };
}

/** One click: logins for every active student who has an email and no login yet. */
export async function createMissingStudentLogins(input: {
  sharedPassword?: string;
  sendEmail: boolean;
}): Promise<ActionResult<{ created: Credential[]; skipped: { name: string; reason: string }[] }>> {
  const { supabase, user } = await requireAdmin();
  if (!isAdminClientConfigured()) return { ok: false, error: NOT_CONFIGURED };
  if (input.sharedPassword) {
    const pw = passwordSchema.safeParse(input.sharedPassword);
    if (!pw.success) return { ok: false, error: pw.error.issues[0]!.message };
  }

  const [{ data: students }, { data: linked }] = await Promise.all([
    supabase.from("students").select("id, full_name, student_email, student_phone").eq("status", "active").order("full_name"),
    supabase.from("profiles").select("student_id").not("student_id", "is", null),
  ]);
  const has = new Set((linked ?? []).map((p) => p.student_id as string));
  const created: Credential[] = [];
  const skipped: { name: string; reason: string }[] = [];

  for (const s of students ?? []) {
    if (has.has(s.id)) continue;
    if (!s.student_email) {
      skipped.push({ name: s.full_name, reason: "No student email on the profile" });
      continue;
    }
    const password = input.sharedPassword || (await makeTempPassword());
    const res = await createAccount({ email: s.student_email, password, role: "student", fullName: s.full_name, studentId: s.id });
    if (!res.ok) {
      skipped.push({ name: s.full_name, reason: res.error });
      continue;
    }
    const emailed = input.sendEmail ? await sendWelcomeEmail({ email: s.student_email, name: s.full_name, password, role: "student" }) : false;
    created.push({ name: s.full_name, email: s.student_email, password, emailed, phone: s.student_phone });
  }
  await logAudit({ id: user.id, email: user.email }, "student_login.bulk_created", null, { count: created.length });
  revalidateUsers();
  return { ok: true, data: { created, skipped } };
}

async function loadTarget(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("profiles").select("id, role, email, full_name, is_active, student_id").eq("id", userId).maybeSingle();
  return data as { id: string; role: Role; email: string | null; full_name: string | null; is_active: boolean; student_id: string | null } | null;
}

async function activeAdminCount() {
  const { count } = await createAdminClient()
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin")
    .eq("is_active", true);
  return count ?? 0;
}

/** Sets a new temporary password. The user must change it at next sign-in. */
export async function resetUserPassword(userId: string, password?: string): Promise<ActionResult<Credential>> {
  const { user } = await requireAdmin();
  if (!isAdminClientConfigured()) return { ok: false, error: NOT_CONFIGURED };
  if (!uuid.safeParse(userId).success) return { ok: false, error: "Invalid request." };
  if (password) {
    const pw = passwordSchema.safeParse(password);
    if (!pw.success) return { ok: false, error: pw.error.issues[0]!.message };
  }
  const target = await loadTarget(userId);
  if (!target) return { ok: false, error: "User not found." };
  const newPassword = password || (await makeTempPassword());

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, { password: newPassword });
  if (error) return { ok: false, error: authError(error.message) };
  await admin.from("profiles").update({ must_change_password: userId !== user.id }).eq("id", userId);
  await logAudit({ id: user.id, email: user.email }, "user.password_reset", target.email);
  revalidateUsers();

  let phone: string | null = null;
  if (target.student_id) {
    const { data } = await admin.from("students").select("student_phone").eq("id", target.student_id).maybeSingle();
    phone = (data?.student_phone as string | null) ?? null;
  }
  return {
    ok: true,
    data: { name: target.full_name ?? target.email ?? "", email: target.email ?? "", password: newPassword, emailed: false, phone },
    message: "Temporary password set",
  };
}

/** Emails the user a "choose a new password" link. */
export async function sendPasswordResetLink(userId: string): Promise<ActionResult> {
  const { user } = await requireAdmin();
  if (!isAdminClientConfigured()) return { ok: false, error: NOT_CONFIGURED };
  if (!isEmailConfigured()) return { ok: false, error: "Email is not set up yet. Use 'Set temporary password' instead." };
  const target = await loadTarget(userId);
  if (!target?.email) return { ok: false, error: "User not found." };

  const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "recovery", email: target.email });
  const hashed = data?.properties?.hashed_token;
  if (error || !hashed) return { ok: false, error: "Could not create the reset link." };
  const url = `${await siteUrl()}/auth/confirm?token_hash=${encodeURIComponent(hashed)}&type=recovery&next=/reset-password`;
  const content = {
    title: "Choose a new password",
    paragraphs: [
      `Hello ${(target.full_name ?? "").split(" ")[0] || "there"},`,
      `${APP_NAME} sent you this link to set a new password. It works once and expires in 1 hour.`,
    ],
    button: { label: "Choose a new password", url },
  };
  try {
    await sendMail({
      to: [target.email],
      subject: `Set your ${APP_NAME} password`,
      html: brandedEmail({ preheader: "Set a new password", ...content }),
      text: plainText(content),
    });
  } catch (e) {
    console.error("[users] reset link email failed:", e);
    return { ok: false, error: "Could not send the email. Check the SMTP settings." };
  }
  await logAudit({ id: user.id, email: user.email }, "user.reset_link_sent", target.email);
  return { ok: true, message: `Reset link sent to ${target.email}` };
}

export async function setUserActive(userId: string, active: boolean): Promise<ActionResult> {
  const { user } = await requireAdmin();
  if (!isAdminClientConfigured()) return { ok: false, error: NOT_CONFIGURED };
  if (!uuid.safeParse(userId).success) return { ok: false, error: "Invalid request." };
  if (userId === user.id) return { ok: false, error: "You cannot disable your own account." };
  const target = await loadTarget(userId);
  if (!target) return { ok: false, error: "User not found." };
  if (!active && target.role === "admin" && (await activeAdminCount()) <= 1) {
    return { ok: false, error: "Keep at least one active admin." };
  }
  const admin = createAdminClient();
  // Banning also stops their current session from refreshing.
  const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: active ? "none" : "876000h" });
  if (error) return { ok: false, error: "Could not update the account." };
  await admin.from("profiles").update({ is_active: active }).eq("id", userId);
  await logAudit({ id: user.id, email: user.email }, active ? "user.enabled" : "user.disabled", target.email);
  revalidateUsers();
  return { ok: true, message: active ? "Account enabled" : "Account disabled. They can no longer sign in." };
}

export async function changeStaffRole(userId: string, role: "admin" | "teacher"): Promise<ActionResult> {
  const { user } = await requireAdmin();
  if (!isAdminClientConfigured()) return { ok: false, error: NOT_CONFIGURED };
  if (!uuid.safeParse(userId).success || !["admin", "teacher"].includes(role)) return { ok: false, error: "Invalid request." };
  if (userId === user.id) return { ok: false, error: "You cannot change your own role." };
  const target = await loadTarget(userId);
  if (!target || target.role === "student") return { ok: false, error: "Only teacher and admin roles can be switched." };
  if (target.role === "admin" && role !== "admin" && (await activeAdminCount()) <= 1) {
    return { ok: false, error: "Keep at least one active admin." };
  }
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(userId, { app_metadata: { role } });
  if (error) return { ok: false, error: "Could not update the role." };
  await admin.from("profiles").update({ role }).eq("id", userId);
  await logAudit({ id: user.id, email: user.email }, "user.role_changed", target.email, { role });
  revalidateUsers();
  return { ok: true, message: `Role changed to ${role}` };
}

export async function deleteUserAccount(userId: string): Promise<ActionResult> {
  const { user } = await requireAdmin();
  if (!isAdminClientConfigured()) return { ok: false, error: NOT_CONFIGURED };
  if (!uuid.safeParse(userId).success) return { ok: false, error: "Invalid request." };
  if (userId === user.id) return { ok: false, error: "You cannot delete your own account." };
  const target = await loadTarget(userId);
  if (!target) return { ok: false, error: "User not found." };
  if (target.role === "admin" && (await activeAdminCount()) <= 1) return { ok: false, error: "Keep at least one active admin." };
  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) return { ok: false, error: "Could not delete the account." };
  await logAudit({ id: user.id, email: user.email }, "user.deleted", target.email, { role: target.role });
  revalidateUsers();
  return {
    ok: true,
    message: target.role === "student" ? "Login removed. The student's records are kept." : "Account deleted",
  };
}
