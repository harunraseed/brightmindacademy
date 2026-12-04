import type { Metadata } from "next";
import { AccountPanel } from "@/components/auth/account-panel";
import { PageHeader } from "@/components/shared/page-header";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const { profile, user } = await requireStaff();
  return (
    <div className="space-y-5">
      <PageHeader title="My account" description="Your sign-in details and password." />
      <AccountPanel profile={profile} email={user.email ?? ""} />
    </div>
  );
}
