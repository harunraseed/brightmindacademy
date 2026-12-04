import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { NewPasswordForm } from "@/components/auth/password-forms";
import { cookies } from "next/headers";
import { getAuth, homeFor } from "@/lib/auth";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  const { user, profile } = await getAuth();
  if (!user) redirect("/forgot-password");
  // Only straight after opening a reset link (or with a temporary password).
  const fromLink = (await cookies()).get("bm_pw_reset")?.value === "1";
  if (!fromLink && !profile?.must_change_password) redirect(homeFor(profile?.role));
  return (
    <AuthShell title="Choose a new password" description={<>Signed in as <strong>{user.email}</strong>.</>}>
      <NewPasswordForm />
    </AuthShell>
  );
}
