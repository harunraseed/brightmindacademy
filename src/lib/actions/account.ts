"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAuth, homeFor } from "@/lib/auth";
import { APP_NAME } from "@/lib/constants";
import { isEmailConfigured, sendMail } from "@/lib/email/mailer";
import { brandedEmail, plainText } from "@/lib/email/templates";
import { allowAttempt } from "@/lib/rate-limit";
import { clientIp, siteUrl } from "@/lib/site-url";
import { createAdminClient, createStatelessClient, isAdminClientConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { changePasswordSchema, newPasswordSchema } from "@/lib/validation";

export type FormState = { error?: string; fieldErrors?: Record<string, string>; success?: string; email?: string };

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Short-lived marker that this browser just opened a valid reset link. */
const RESET_COOKIE = "bm_pw_reset";

const GENERIC_SENT =
  "If an account exists for this email, a reset link is on its way. Check your inbox and spam folder. The link works for 1 hour.";

/** Step 1 of "Forgot password": email a one-time reset link. Never reveals whether the email exists. */
export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.string().trim().toLowerCase().email("Enter a valid email address").safeParse(formData.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0]!.message, email: String(formData.get("email") ?? "") };
  const email = parsed.data;

  const ip = await clientIp();
  const ok = (await allowAttempt(`reset:email:${email}`, 3, 60 * 60)) && (await allowAttempt(`reset:ip:${ip}`, 10, 60 * 60));
  if (!ok) return { error: "Too many requests. Please wait an hour and try again.", email };

  const base = await siteUrl();

  // Preferred: a branded email sent from the academy's own address (no Supabase email limits).
  if (isEmailConfigured() && isAdminClientConfigured()) {
    try {
      const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "recovery", email });
      const hashed = data?.properties?.hashed_token;
      if (!error && hashed) {
        const url = `${base}/auth/confirm?token_hash=${encodeURIComponent(hashed)}&type=recovery&next=/reset-password`;
        const content = {
          title: "Reset your password",
          paragraphs: [
            "We received a request to reset the password for your BrightMind Academy account.",
            "Tap the button below to choose a new password. The link works once and expires in 1 hour.",
            "If you did not ask for this, you can ignore this email. Your password will not change.",
          ],
          button: { label: "Choose a new password", url },
        };
        await sendMail({
          to: [email],
          subject: `Reset your ${APP_NAME} password`,
          html: brandedEmail({ preheader: "Choose a new password for your account", ...content }),
          text: plainText(content),
        });
      }
    } catch (e) {
      console.error("[reset] could not send reset email:", e);
    }
    return { success: GENERIC_SENT };
  }

  // Fallback: Supabase sends the email (set up the "Reset password" template, see README).
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${base}/auth/confirm?next=/reset-password` });
  if (error && error.status === 429) return { error: "Too many requests. Please wait a few minutes and try again.", email };
  if (error) console.error("[reset] supabase reset failed:", error.message);
  return { success: GENERIC_SENT };
}

/** Step 2: the link from the email. Runs when the user taps "Continue" (so email scanners cannot use up the link). */
export async function confirmEmailLink(_prev: FormState, formData: FormData): Promise<FormState> {
  const tokenHash = String(formData.get("token_hash") ?? "");
  const code = String(formData.get("code") ?? "");
  const type = String(formData.get("type") ?? "recovery");
  const nextRaw = String(formData.get("next") ?? "/reset-password");
  const next = /^\/(?![\\/])[A-Za-z0-9/_?=&.-]*$/.test(nextRaw) ? nextRaw : "/reset-password";

  const supabase = await createClient();
  let failed = false;
  if (tokenHash) {
    const allowedTypes = ["recovery", "invite", "magiclink", "email"] as const;
    const otpType = (allowedTypes as readonly string[]).includes(type) ? (type as (typeof allowedTypes)[number]) : "recovery";
    const { error } = await supabase.auth.verifyOtp({ type: otpType, token_hash: tokenHash });
    failed = Boolean(error);
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    failed = Boolean(error);
  } else {
    failed = true;
  }
  if (failed) return { error: "This link has expired or was already used. Please ask for a new one." };
  (await cookies()).set(RESET_COOKIE, "1", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 15 * 60 });
  redirect(next);
}

/** Step 3 (and first sign-in): set a new password for the signed-in user. */
export async function setNewPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const { supabase, user, profile } = await getAuth();
  if (!user) return { error: "Your link has expired. Please ask for a new reset link." };
  // Without the current password, only allow this right after a reset link or at first sign-in.
  const jar = await cookies();
  if (!profile?.must_change_password && jar.get(RESET_COOKIE)?.value !== "1") {
    return { error: "For your safety, open the reset link from your email again, or change your password from My account." };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    const msg =
      error.code === "same_password"
        ? "Pick a password different from your current one."
        : error.code === "weak_password"
          ? "This password is too easy to guess. Try a longer one."
          : "Could not update your password. Please try again.";
    return { error: msg };
  }
  await supabase.rpc("mark_password_changed");
  jar.delete(RESET_COOKIE);
  redirect(homeFor(profile?.role));
}

/** Change password from the Account page (asks for the current password first). */
export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = changePasswordSchema.safeParse({
    current: formData.get("current"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const { supabase, user } = await getAuth();
  if (!user?.email) return { error: "Please sign in again." };

  if (!(await allowAttempt(`pwchange:${user.id}`, 5, 15 * 60))) {
    return { error: "Too many attempts. Please wait 15 minutes." };
  }
  // Check the current password without touching this browser's session.
  const probe = createStatelessClient();
  const check = await probe.auth.signInWithPassword({ email: user.email, password: parsed.data.current });
  if (check.error) return { fieldErrors: { current: "Current password is not correct" } };
  // End only the probe session ("local"), never the user's other sessions.
  await probe.auth.signOut({ scope: "local" }).catch(() => undefined);

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "Could not update your password. Please try again." };
  await supabase.rpc("mark_password_changed");
  return { success: "Password changed. Use the new password next time you sign in." };
}
