"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { homeFor } from "@/lib/auth";
import { clientIp } from "@/lib/site-url";
import { allowAttempt } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(6, "Enter your password"),
  next: z.string().optional(),
});

export type LoginState = { error?: string; email?: string };

/** Only allow internal paths that this role may open, never "//evil.com" or "https://...". */
function safeNext(next: string | undefined, role: string | undefined) {
  const home = homeFor(role);
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return home;
  const isStudentArea = next === "/student" || next.startsWith("/student/");
  if (role === "student" && !isStudentArea) return home;
  if (role !== "student" && isStudentArea) return home;
  return next;
}

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid details", email: String(formData.get("email") ?? "") };
  }
  const { email, password, next } = parsed.data;

  // Slow down password guessing (Supabase Auth also limits by IP).
  const ip = await clientIp();
  const allowed = (await allowAttempt(`login:email:${email}`, 8, 15 * 60)) && (await allowAttempt(`login:ip:${ip}`, 30, 15 * 60));
  if (!allowed) return { error: "Too many attempts. Please wait 15 minutes and try again.", email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.user) {
    const message =
      error?.message === "Invalid login credentials"
        ? "Incorrect email or password."
        : error?.status === 429
          ? "Too many attempts. Please wait a minute and try again."
          : error?.code === "user_banned"
            ? "This account is disabled. Please contact the academy."
            : "Could not sign in. Please try again.";
    return { error: message, email };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active, must_change_password")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return { error: "This account is disabled. Please contact the academy.", email };
  }

  if (profile.must_change_password) redirect("/change-password");
  redirect(safeNext(next, profile.role));
}
