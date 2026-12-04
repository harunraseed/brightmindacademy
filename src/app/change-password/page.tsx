import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { NewPasswordForm } from "@/components/auth/password-forms";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { homeFor, requireProfile } from "@/lib/auth";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Set your password" };

/** First sign-in with a temporary password: the user must pick their own before going further. */
export default async function ChangePasswordPage() {
  const { profile, user } = await requireProfile(true);
  if (!profile.must_change_password) redirect(homeFor(profile.role));
  return (
    <AuthShell
      title="Set your own password"
      description={
        <>
          Welcome{profile.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}! You signed in with a temporary password. Choose
          your own to keep your account safe ({user.email}).
        </>
      }
      footer={<SignOutButton className="mx-auto w-auto justify-center" />}
    >
      <NewPasswordForm submitLabel="Save and continue" />
    </AuthShell>
  );
}
