import { ShieldCheck, UserRound } from "lucide-react";
import { RoleBadge } from "@/components/shared/badges";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_TIMEZONE } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import type { Profile } from "@/lib/types";
import { ChangePasswordForm } from "./password-forms";

export function AccountPanel({ profile, email, extra }: { profile: Profile; email: string; extra?: React.ReactNode }) {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserRound className="size-4 text-slate-400" /> Profile
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Name</p>
            <p className="font-medium text-slate-900">{profile.full_name || "-"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Sign-in email</p>
            <p className="font-medium break-all text-slate-900">{email}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Role</p>
            <RoleBadge role={profile.role} />
          </div>
          {extra}
          <div>
            <p className="text-xs text-muted-foreground">Password last changed</p>
            <p className="text-slate-800">{profile.password_changed_at ? formatDateInTz(profile.password_changed_at, "d MMM yyyy", APP_TIMEZONE) : "Never"}</p>
          </div>
        </CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-slate-400" /> Change password
          </CardTitle>
          <CardDescription>Forgot your current password? Sign out and use “Forgot password?” on the sign-in page.</CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
      </Card>
    </div>
  );
}
