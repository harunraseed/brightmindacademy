"use client";

import Link from "next/link";
import { useState } from "react";
import { KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Credential } from "@/lib/actions/users";
import { CreateStudentLoginDialog, type LoginCandidate } from "./create-login-dialog";
import { CredentialsDialog } from "./credentials-dialog";

export function StudentLoginCard({
  student,
  login,
  isAdmin,
  defaultPassword,
  emailEnabled,
}: {
  student: LoginCandidate;
  login: { email: string | null; is_active: boolean; must_change_password: boolean } | null;
  isAdmin: boolean;
  defaultPassword: string;
  emailEnabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [creds, setCreds] = useState<Credential[]>([]);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-slate-400" /> Student login
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {login ? (
          <>
            <p className="truncate font-medium text-slate-900">{login.email}</p>
            <p className="text-muted-foreground">
              {!login.is_active ? "Disabled" : login.must_change_password ? "Created. Waiting for first sign-in." : "Active"}
            </p>
            {isAdmin && (
              <Button asChild variant="outline" size="sm">
                <Link href="/users">
                  <KeyRound /> Manage in Users
                </Link>
              </Button>
            )}
          </>
        ) : isAdmin ? (
          <>
            <p className="text-muted-foreground">No login yet. Create one so {student.full_name.split(" ")[0]} can see homework, worksheets and results.</p>
            <Button size="sm" variant="brand" onClick={() => setOpen(true)}>
              <UserPlus /> Create login
            </Button>
          </>
        ) : (
          <p className="text-muted-foreground">No login yet. Ask an admin to create one.</p>
        )}
      </CardContent>
      {isAdmin && !login && (
        <CreateStudentLoginDialog
          open={open}
          onOpenChange={setOpen}
          candidates={[student]}
          defaultStudentId={student.id}
          defaultPassword={defaultPassword}
          emailEnabled={emailEnabled}
          onCreated={(c) => setCreds([c])}
        />
      )}
      <CredentialsDialog items={creds} onClose={() => setCreds([])} />
    </Card>
  );
}
