import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { UsersView } from "@/components/users/users-view";
import { requireAdmin } from "@/lib/auth";
import { getUsersPageData } from "@/lib/data/academics";
import { suggestedPassword } from "@/lib/default-password";
import { isEmailConfigured } from "@/lib/email/mailer";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  const { user } = await requireAdmin();
  const data = await getUsersPageData();
  return (
    <div className="space-y-5">
      <PageHeader
        title="User management"
        description="Create student and teacher logins, reset passwords, and turn access on or off. Each role only sees its own area."
      />
      <UsersView
        users={data.users}
        candidates={data.studentsWithoutLogin.filter((s) => s.status === "active")}
        audit={data.audit}
        currentUserId={user.id}
        configured={data.configured}
        emailEnabled={isEmailConfigured()}
        defaultPassword={suggestedPassword()}
      />
    </div>
  );
}
