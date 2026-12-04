import type { Metadata } from "next";
import { AccountPanel } from "@/components/auth/account-panel";
import { PageHeader } from "@/components/shared/page-header";
import { getMe } from "@/lib/data/portal";

export const metadata: Metadata = { title: "My account" };

export default async function StudentAccountPage() {
  const { me, profile, user } = await getMe();
  return (
    <div className="space-y-5">
      <PageHeader title="My account" description="Your sign-in details and password." />
      <AccountPanel
        profile={profile}
        email={user.email ?? ""}
        extra={
          <div>
            <p className="text-xs text-muted-foreground">Class</p>
            <p className="font-medium text-slate-900">
              Grade {me.grade} · {me.board}
            </p>
          </div>
        }
      />
    </div>
  );
}
