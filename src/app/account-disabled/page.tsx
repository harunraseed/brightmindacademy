import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { Button } from "@/components/ui/button";
import { getAuth } from "@/lib/auth";

export const metadata: Metadata = { title: "Account not available" };

export default async function AccountDisabledPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams;
  const { user } = await getAuth();
  const text =
    reason === "unlinked"
      ? "Your login is not linked to a student record yet. Please ask the academy to finish setting up your account."
      : "This account is disabled or not set up. Please contact the academy if you think this is a mistake.";
  return (
    <AuthShell title="Account not available" description={text}>
      {user ? (
        <SignOutButton className="justify-center border" />
      ) : (
        <Button asChild className="w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      )}
    </AuthShell>
  );
}
