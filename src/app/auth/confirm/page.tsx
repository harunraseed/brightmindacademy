import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ConfirmLinkForm } from "@/components/auth/password-forms";

export const metadata: Metadata = { title: "Confirm" };

export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; code?: string; type?: string; next?: string }>;
}) {
  const { token_hash, code, type, next } = await searchParams;
  return (
    <AuthShell title="Reset your password" description="Tap Continue to choose a new password for your account.">
      <ConfirmLinkForm tokenHash={token_hash} code={code} type={type} next={next} />
    </AuthShell>
  );
}
