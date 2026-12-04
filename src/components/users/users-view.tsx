"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  MoreHorizontal,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { GradeBadge, RoleBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  changeStaffRole,
  createMissingStudentLogins,
  deleteUserAccount,
  resetUserPassword,
  sendPasswordResetLink,
  setUserActive,
  type Credential,
} from "@/lib/actions/users";
import { APP_TIMEZONE } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import type { ManagedUser } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CreateStaffDialog, CreateStudentLoginDialog, type LoginCandidate } from "./create-login-dialog";
import { CredentialsDialog } from "./credentials-dialog";

type Filter = "all" | "staff" | "students" | "disabled";
type Confirm = { kind: "disable" | "enable" | "delete" | "role"; user: ManagedUser; role?: "admin" | "teacher" } | null;

export function UsersView({
  users,
  candidates,
  audit,
  currentUserId,
  configured,
  emailEnabled,
  defaultPassword,
}: {
  users: ManagedUser[];
  candidates: LoginCandidate[];
  audit: { id: number; actor_email: string | null; action: string; target: string | null; created_at: string }[];
  currentUserId: string;
  configured: boolean;
  emailEnabled: boolean;
  defaultPassword: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [creds, setCreds] = useState<Credential[]>([]);
  const [staffOpen, setStaffOpen] = useState(false);
  const [studentOpen, setStudentOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [dialogKey, setDialogKey] = useState(0);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [pending, start] = useTransition();

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === "staff" && u.role === "student") return false;
      if (filter === "students" && u.role !== "student") return false;
      if (filter === "disabled" && u.is_active) return false;
      return !q || [u.full_name ?? "", u.email ?? "", u.student?.full_name ?? ""].some((v) => v.toLowerCase().includes(q));
    });
  }, [users, filter, query]);

  const counts = {
    staff: users.filter((u) => u.role !== "student").length,
    students: users.filter((u) => u.role === "student").length,
    disabled: users.filter((u) => !u.is_active).length,
  };

  function open(setter: (v: boolean) => void) {
    setDialogKey((k) => k + 1);
    setter(true);
  }

  function run(fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) {
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message ?? "Done");
      else toast.error(res.error ?? "Something went wrong");
    });
  }

  function resetPassword(u: ManagedUser) {
    start(async () => {
      const res = await resetUserPassword(u.id);
      if (!res.ok || !res.data) return void toast.error(res.ok ? "Could not reset." : res.error);
      setCreds([res.data]);
    });
  }

  function doConfirm() {
    if (!confirm) return;
    const { kind, user, role } = confirm;
    setConfirm(null);
    if (kind === "disable") run(() => setUserActive(user.id, false));
    if (kind === "enable") run(() => setUserActive(user.id, true));
    if (kind === "delete") run(() => deleteUserAccount(user.id));
    if (kind === "role" && role) run(() => changeStaffRole(user.id, role));
  }

  return (
    <div className="space-y-4">
      {!configured && (
        <Card className="flex gap-3 border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="size-5 shrink-0" />
          <p>
            Add <code className="rounded bg-amber-100 px-1">SUPABASE_SERVICE_ROLE_KEY</code> to your environment to create logins, reset passwords and share files. See README, step 3.
          </p>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="brand" onClick={() => open(setStudentOpen)} disabled={!configured || candidates.length === 0}>
          <UserPlus /> Student login
        </Button>
        <Button variant="outline" onClick={() => open(setBulkOpen)} disabled={!configured || candidates.length === 0}>
          <Users /> Logins for all students ({candidates.length})
        </Button>
        <Button variant="outline" onClick={() => open(setStaffOpen)} disabled={!configured}>
          <UserCog /> Teacher / admin
        </Button>
      </div>

      <Tabs defaultValue="accounts" className="space-y-4">
        <TabsList>
          <TabsTrigger value="accounts">Accounts</TabsTrigger>
          <TabsTrigger value="nologin">Students without login ({candidates.length})</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="accounts" className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", `All (${users.length})`],
                  ["staff", `Staff (${counts.staff})`],
                  ["students", `Students (${counts.students})`],
                  ["disabled", `Disabled (${counts.disabled})`],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  onClick={() => setFilter(v)}
                  className={cn("rounded-full border px-3 py-1 text-sm transition", filter === v ? "border-primary bg-primary text-white" : "bg-card text-slate-600 hover:bg-slate-50")}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or email…" className="pl-9" aria-label="Search users" />
            </div>
          </div>

          <Card className="overflow-hidden">
            {shown.length === 0 ? (
              <EmptyState illustration="search" title="No accounts here" compact />
            ) : (
              <ul className="divide-y">
                {shown.map((u) => {
                  const self = u.id === currentUserId;
                  return (
                    <li key={u.id} className={cn("flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5", !u.is_active && "bg-slate-50/70")}>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-medium text-slate-900">{u.full_name || u.email}</p>
                          <RoleBadge role={u.role} />
                          {self && <Badge>You</Badge>}
                          {!u.is_active && <Badge className="bg-rose-50 text-rose-700 ring-rose-600/20">Disabled</Badge>}
                          {u.is_active && u.must_change_password && <Badge className="bg-amber-50 text-amber-800 ring-amber-600/20">Temporary password</Badge>}
                        </div>
                        <p className="mt-0.5 truncate text-sm text-muted-foreground">
                          {u.email}
                          {u.student && (
                            <>
                              {" · "}
                              <Link href={`/students/${u.student.id}`} className="hover:text-slate-900 hover:underline">
                                {u.student.grade} {u.student.board}
                              </Link>
                            </>
                          )}
                          {u.role === "student" && !u.student && " · not linked to a student"}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs whitespace-nowrap text-muted-foreground">
                          {u.last_sign_in_at ? `Last sign-in ${formatDateInTz(u.last_sign_in_at, "d MMM, h:mm a", APP_TIMEZONE)}` : "Never signed in"}
                        </span>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${u.email}`} disabled={!configured || pending}>
                              {pending ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-60">
                            <DropdownMenuItem onSelect={() => resetPassword(u)}>
                              <KeyRound /> Set temporary password
                            </DropdownMenuItem>
                            <DropdownMenuItem disabled={!emailEnabled} onSelect={() => run(() => sendPasswordResetLink(u.id))}>
                              <Mail /> Email a reset link
                            </DropdownMenuItem>
                            {u.role !== "student" && !self && (
                              <DropdownMenuItem onSelect={() => setConfirm({ kind: "role", user: u, role: u.role === "admin" ? "teacher" : "admin" })}>
                                <ShieldCheck /> Make {u.role === "admin" ? "teacher" : "admin"}
                              </DropdownMenuItem>
                            )}
                            {!self && (
                              <>
                                <DropdownMenuSeparator />
                                {u.is_active ? (
                                  <DropdownMenuItem onSelect={() => setConfirm({ kind: "disable", user: u })}>
                                    <Ban /> Disable sign-in
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem onSelect={() => setConfirm({ kind: "enable", user: u })}>
                                    <CheckCircle2 /> Enable sign-in
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem variant="destructive" onSelect={() => setConfirm({ kind: "delete", user: u })}>
                                  <Trash2 /> {u.role === "student" ? "Remove login" : "Delete account"}
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="nologin">
          <Card className="overflow-hidden">
            {candidates.length === 0 ? (
              <EmptyState illustration="relax" title="Every student has a login" compact />
            ) : (
              <ul className="divide-y">
                {candidates.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{c.full_name}</p>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <GradeBadge grade={c.grade} />
                        <span>{c.board}</span>
                        <span>· {c.student_email || "no email on profile"}</span>
                      </div>
                    </div>
                    <Button size="sm" variant="outline" disabled={!configured} onClick={() => open(setStudentOpen)}>
                      <UserPlus /> Create
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="activity">
          <Card className="overflow-hidden">
            {audit.length === 0 ? (
              <EmptyState illustration="calendar" title="No activity yet" description="Account changes and shared reports are recorded here." compact />
            ) : (
              <ul className="divide-y text-sm">
                {audit.map((a) => (
                  <li key={a.id} className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <span className="text-slate-800">
                      <span className="font-medium">{a.actor_email ?? "System"}</span> · {a.action.replace(/[._]/g, " ")}
                      {a.target ? <span className="text-muted-foreground"> · {a.target}</span> : null}
                    </span>
                    <span className="text-xs text-muted-foreground">{formatDateInTz(a.created_at, "d MMM, h:mm a", APP_TIMEZONE)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      <CreateStaffDialog key={`s${dialogKey}`} open={staffOpen} onOpenChange={setStaffOpen} defaultPassword={defaultPassword} emailEnabled={emailEnabled} onCreated={(c) => setCreds([c])} />
      <CreateStudentLoginDialog
        key={`l${dialogKey}`}
        open={studentOpen}
        onOpenChange={setStudentOpen}
        candidates={candidates}
        defaultPassword={defaultPassword}
        emailEnabled={emailEnabled}
        onCreated={(c) => setCreds([c])}
      />
      <BulkDialog key={`b${dialogKey}`} open={bulkOpen} onOpenChange={setBulkOpen} candidates={candidates} emailEnabled={emailEnabled} defaultPassword={defaultPassword} onDone={setCreds} />
      <CredentialsDialog items={creds} onClose={() => setCreds([])} />

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "disable" && `Disable ${confirm.user.email}?`}
              {confirm?.kind === "enable" && `Enable ${confirm.user.email}?`}
              {confirm?.kind === "delete" && (confirm.user.role === "student" ? `Remove ${confirm.user.email}'s login?` : `Delete ${confirm.user.email}?`)}
              {confirm?.kind === "role" && `Make ${confirm.user.email} ${confirm.role === "admin" ? "an admin" : "a teacher"}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "disable" && "They are signed out and cannot sign in until you enable them again. Their data is kept."}
              {confirm?.kind === "enable" && "They can sign in again with their current password."}
              {confirm?.kind === "delete" &&
                (confirm.user.role === "student"
                  ? "The student record, homework, marks and attendance are kept. You can create a new login later."
                  : "The account is removed permanently. This cannot be undone.")}
              {confirm?.kind === "role" && (confirm.role === "admin" ? "Admins can manage fees and all user accounts." : "Teachers cannot see fees or manage accounts.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={confirm?.kind === "enable" || confirm?.kind === "role" ? "bg-primary hover:bg-primary/90" : undefined}
              onClick={doConfirm}
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BulkDialog({
  open,
  onOpenChange,
  candidates,
  emailEnabled,
  defaultPassword,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  candidates: LoginCandidate[];
  emailEnabled: boolean;
  defaultPassword: string;
  onDone: (c: Credential[]) => void;
}) {
  const [mode, setMode] = useState<"random" | "shared">("random");
  const [shared, setShared] = useState(defaultPassword);
  const [sendEmail, setSendEmail] = useState(emailEnabled);
  const [pending, start] = useTransition();
  const withEmail = candidates.filter((c) => c.student_email).length;

  function go() {
    start(async () => {
      const res = await createMissingStudentLogins({ sharedPassword: mode === "shared" ? shared : undefined, sendEmail: sendEmail && emailEnabled });
      if (!res.ok || !res.data) return void toast.error(res.ok ? "Could not create logins." : res.error);
      const { created, skipped } = res.data;
      toast.success(`${created.length} login${created.length === 1 ? "" : "s"} created`);
      if (skipped.length) toast.message(`${skipped.length} skipped: ${skipped.map((s) => `${s.name} (${s.reason})`).join("; ")}`, { duration: 9000 });
      onOpenChange(false);
      onDone(created);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create logins for all students</DialogTitle>
          <DialogDescription>
            {withEmail} of {candidates.length} students have an email on their profile and will get a login. Add emails on the Students page for the rest.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          {(["random", "shared"] as const).map((m) => (
            <label key={m} className="flex items-start gap-3 rounded-lg border p-3 text-sm">
              <input type="radio" name="pwmode" className="mt-0.5 size-4 accent-[var(--primary)]" checked={mode === m} onChange={() => setMode(m)} />
              <span>
                <span className="font-medium text-slate-900">{m === "random" ? "A different random password for each (safer)" : "One default password for everyone"}</span>
                <span className="block text-muted-foreground">Everyone must set their own password at first sign-in.</span>
              </span>
            </label>
          ))}
          {mode === "shared" && (
            <div className="space-y-1.5">
              <Label htmlFor="shared-pw">Default password</Label>
              <Input id="shared-pw" value={shared} onChange={(e) => setShared(e.target.value)} className="font-mono" autoComplete="off" />
            </div>
          )}
          <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={sendEmail && emailEnabled} disabled={!emailEnabled} onChange={(e) => setSendEmail(e.target.checked)} />
            <span>
              <span className="font-medium text-slate-900">Email each student their login</span>
              <span className="block text-muted-foreground">{emailEnabled ? "A welcome email with the sign-in link." : "Email is not set up. Share by WhatsApp from the next screen."}</span>
            </span>
          </label>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={go} disabled={pending || withEmail === 0}>
            {pending && <Loader2 className="animate-spin" />}
            Create {withEmail} login{withEmail === 1 ? "" : "s"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
