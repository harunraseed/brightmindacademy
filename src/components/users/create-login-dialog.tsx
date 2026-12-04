"use client";

import { useState, useTransition } from "react";
import { Dices, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createStaffUser, createStudentLogin, generatePassword, type Credential } from "@/lib/actions/users";
import type { Board, Grade } from "@/lib/types";

export type LoginCandidate = { id: string; full_name: string; grade: Grade; board: Board; student_email: string | null; student_phone?: string | null };

function PasswordField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [pending, start] = useTransition();
  return (
    <Field label="Temporary password" htmlFor="pw" hint="At least 8 characters with a letter and a number. They must change it at first sign-in." required>
      <div className="flex gap-2">
        <Input id="pw" value={value} onChange={(e) => onChange(e.target.value)} className="font-mono" autoComplete="off" spellCheck={false} />
        <Button type="button" variant="outline" onClick={() => start(async () => onChange(await generatePassword()))} disabled={pending} title="Generate">
          {pending ? <Loader2 className="animate-spin" /> : <Dices />}
          <span className="sr-only sm:not-sr-only">New</span>
        </Button>
      </div>
    </Field>
  );
}

function EmailToggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled: boolean }) {
  return (
    <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
      <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={checked && !disabled} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="font-medium text-slate-900">Email the login details</span>
        <span className="block text-muted-foreground">{disabled ? "Email is not set up. You can share by WhatsApp after creating." : "Sends a welcome email with the sign-in link."}</span>
      </span>
    </label>
  );
}

/** Create a login for one student. */
export function CreateStudentLoginDialog({
  open,
  onOpenChange,
  candidates,
  defaultStudentId,
  defaultPassword,
  emailEnabled,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  candidates: LoginCandidate[];
  defaultStudentId?: string;
  defaultPassword: string;
  emailEnabled: boolean;
  onCreated: (c: Credential) => void;
}) {
  const first = candidates.find((c) => c.id === defaultStudentId) ?? candidates[0];
  const [studentId, setStudentId] = useState(first?.id ?? "");
  const [email, setEmail] = useState(first?.student_email ?? "");
  const [password, setPassword] = useState(defaultPassword);
  const [sendEmail, setSendEmail] = useState(emailEnabled);
  const [pending, start] = useTransition();

  function choose(id: string) {
    setStudentId(id);
    setEmail(candidates.find((c) => c.id === id)?.student_email ?? "");
  }

  function submit() {
    start(async () => {
      const res = await createStudentLogin({ student_id: studentId, email, password, send_email: sendEmail && emailEnabled });
      if (!res.ok || !res.data) return void toast.error(res.ok ? "Could not create the login." : res.error);
      toast.success(res.message ?? "Login created");
      onOpenChange(false);
      onCreated(res.data);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create student login</DialogTitle>
          <DialogDescription>The student signs in with this email and sees only their own work.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          {candidates.length === 0 ? (
            <p className="text-sm text-muted-foreground">Every student already has a login.</p>
          ) : (
            <>
              <Field label="Student" required>
                <Select value={studentId} onValueChange={choose}>
                  <SelectTrigger aria-label="Student">
                    <SelectValue placeholder="Choose a student" />
                  </SelectTrigger>
                  <SelectContent>
                    {candidates.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.full_name} · {c.grade} {c.board}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Login email" htmlFor="login-email" hint="Usually the student's own email. Used for sign-in and password reset." required>
                <Input id="login-email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@gmail.com" />
              </Field>
              <PasswordField value={password} onChange={setPassword} />
              <EmailToggle checked={sendEmail} onChange={setSendEmail} disabled={!emailEnabled} />
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending || !studentId || !email || !password}>
            {pending && <Loader2 className="animate-spin" />}
            Create login
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Create a teacher or admin account. */
export function CreateStaffDialog({
  open,
  onOpenChange,
  defaultPassword,
  emailEnabled,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  defaultPassword: string;
  emailEnabled: boolean;
  onCreated: (c: Credential) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"teacher" | "admin">("teacher");
  const [password, setPassword] = useState(defaultPassword);
  const [sendEmail, setSendEmail] = useState(emailEnabled);
  const [pending, start] = useTransition();

  function submit() {
    start(async () => {
      const res = await createStaffUser({ full_name: name, email, role, password, send_email: sendEmail && emailEnabled });
      if (!res.ok || !res.data) return void toast.error(res.ok ? "Could not create the account." : res.error);
      toast.success(res.message ?? "Account created");
      onOpenChange(false);
      onCreated(res.data);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a teacher or admin</DialogTitle>
          <DialogDescription>Teachers manage classes, attendance, homework, worksheets, tests and reports. Admins can also manage fees and users.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <Field label="Full name" htmlFor="staff-name" required>
            <Input id="staff-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya Nair" />
          </Field>
          <Field label="Email" htmlFor="staff-email" required>
            <Input id="staff-email" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teacher@gmail.com" />
          </Field>
          <Field label="Role" required>
            <Select value={role} onValueChange={(v) => setRole(v as "teacher" | "admin")}>
              <SelectTrigger aria-label="Role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="teacher">Teacher</SelectItem>
                <SelectItem value="admin">Admin (full access)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <PasswordField value={password} onChange={setPassword} />
          <EmailToggle checked={sendEmail} onChange={setSendEmail} disabled={!emailEnabled} />
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending || !name || !email || !password}>
            {pending && <Loader2 className="animate-spin" />}
            Create account
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
