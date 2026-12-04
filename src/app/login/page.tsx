import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const { next, reset } = await searchParams;

  return (
    <AuthShell
      title="Welcome back"
      description="Students and teachers sign in here with the email given by the academy."
      footer="Accounts are created by the academy. Ask your teacher if you do not have one yet."
    >
      {reset === "1" && (
        <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700" role="status">
          Password updated. Sign in with your new password.
        </p>
      )}
      <LoginForm next={next} />
    </AuthShell>
  );
}
