import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/lib/types";

export const STAFF_ROLES: Role[] = ["admin", "teacher"];

export function isStaffRole(role: string | null | undefined): role is "admin" | "teacher" {
  return role === "admin" || role === "teacher";
}

/** Where each role lands after signing in. */
export function homeFor(role: string | null | undefined): string {
  return role === "student" ? "/student" : "/dashboard";
}

/** Signed-in user + profile (or nulls). Cached per request. */
export const getAuth = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };
  const { data } = await supabase
    .from("profiles")
    .select("id, role, full_name, email, student_id, is_active, must_change_password, password_changed_at, created_at")
    .eq("id", user.id)
    .maybeSingle();
  return { supabase, user, profile: (data as Profile | null) ?? null };
});

/**
 * Any signed-in, active account. Sends people who still have a temporary password
 * to /change-password first (unless allowPasswordChange is set on that page itself).
 */
export const requireProfile = cache(async (allowPasswordChange = false) => {
  const { supabase, user, profile } = await getAuth();
  if (!user) redirect("/login");
  if (!profile || !profile.is_active) redirect("/account-disabled");
  if (profile.must_change_password && !allowPasswordChange) redirect("/change-password");
  return { supabase, user, profile };
});

/** Admin or teacher. Students are sent to their portal. */
export async function requireStaff() {
  const ctx = await requireProfile();
  if (!isStaffRole(ctx.profile.role)) redirect(homeFor(ctx.profile.role));
  return ctx;
}

/** Admin only (user management, fees). */
export async function requireAdmin() {
  const ctx = await requireProfile();
  if (ctx.profile.role !== "admin") redirect(homeFor(ctx.profile.role));
  return ctx;
}

/** A student account linked to a student record. */
export async function requireStudent() {
  const ctx = await requireProfile();
  if (ctx.profile.role !== "student") redirect(homeFor(ctx.profile.role));
  if (!ctx.profile.student_id) redirect("/account-disabled?reason=unlinked");
  return { ...ctx, studentId: ctx.profile.student_id };
}
