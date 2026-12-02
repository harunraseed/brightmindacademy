"use client";

import { useState, useTransition } from "react";
import { Loader2, Mail, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { emailClassInvite } from "@/lib/actions/sessions";
import { APP_NAME, APP_TIMEZONE, tzShortLabel } from "@/lib/constants";
import { formatDateInTz, formatTimeInTz } from "@/lib/dates";
import { buildClassMessage, buildWhatsAppUrl } from "@/lib/format";
import type { SessionWithStudent } from "@/lib/types";
import { cn } from "@/lib/utils";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Share one class by WhatsApp (parent / student) or email (parent / student / any address). */
export function ShareClassPanel({
  session,
  link,
  emailEnabled,
}: {
  session: SessionWithStudent;
  link: string | null;
  emailEnabled: boolean;
}) {
  const student = session.student;
  const [toParent, setToParent] = useState(Boolean(student?.parent_email));
  const [toStudent, setToStudent] = useState(false);
  const [others, setOthers] = useState("");
  const [sending, startSend] = useTransition();
  if (!student) return null;

  const cancelled = session.status === "cancelled";
  const when = `${formatDateInTz(session.start_datetime, "EEE, d MMM")} at ${formatTimeInTz(session.start_datetime)} ${tzShortLabel(APP_TIMEZONE)}`;
  const studentWhen =
    student.timezone && student.timezone !== APP_TIMEZONE
      ? `${formatDateInTz(session.start_datetime, "EEE, d MMM", student.timezone)} at ${formatTimeInTz(session.start_datetime, student.timezone)} ${tzShortLabel(student.timezone)}`
      : undefined;
  const message = buildClassMessage({
    studentName: student.full_name,
    subject: session.subject ?? session.title,
    when,
    studentWhen,
    link,
    cancelled,
    academyName: APP_NAME,
  });

  const otherList = others
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const badOther = otherList.find((e) => !EMAIL_RE.test(e));
  const recipients = [
    toParent ? student.parent_email : null,
    toStudent ? student.student_email : null,
    ...otherList,
  ].filter((e): e is string => Boolean(e));

  const subject = `${cancelled ? "Cancelled: " : ""}${session.subject ?? "Class"} for ${student.full_name}, ${when}`;
  const mailto = `mailto:${recipients.join(",")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message.replace(/\*/g, ""))}`;

  function send() {
    if (badOther) return void toast.error(`"${badOther}" is not a valid email`);
    startSend(async () => {
      const res = await emailClassInvite(session.id, { parent: toParent, student: toStudent, others: otherList });
      if (res.ok) toast.success(res.message ?? "Invite sent");
      else toast.error(res.error);
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <WhatsAppLink phone={student.parent_phone} message={message} label="Parent" />
        <WhatsAppLink phone={student.student_phone} message={message} label="Student" />
      </div>

      <div className="space-y-2.5 rounded-xl border p-3">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Mail className="size-4 text-slate-400" /> Email {cancelled ? "cancellation" : "calendar invite"}
        </p>
        <Check label="Parent" email={student.parent_email} checked={toParent} onChange={setToParent} />
        <Check label="Student" email={student.student_email} checked={toStudent} onChange={setToStudent} />
        <Input
          value={others}
          onChange={(e) => setOthers(e.target.value)}
          placeholder="Other emails, separated by commas"
          inputMode="email"
          aria-label="Other email addresses"
          aria-invalid={!!badOther}
        />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={send} disabled={!emailEnabled || sending || recipients.length === 0}>
            {sending ? <Loader2 className="animate-spin" /> : <Send />}
            Send invite
          </Button>
          <Button size="sm" variant="outline" asChild>
            <a
              href={recipients.length ? mailto : undefined}
              aria-disabled={recipients.length === 0}
              className={cn(recipients.length === 0 && "pointer-events-none opacity-50")}
            >
              Open in email app
            </a>
          </Button>
        </div>
        {!emailEnabled && (
          <p className="text-xs text-muted-foreground">
            &quot;Send invite&quot; needs email set up (see README). &quot;Open in email app&quot; works now.
          </p>
        )}
      </div>
    </div>
  );
}

function WhatsAppLink({ phone, message, label }: { phone: string | null; message: string; label: string }) {
  const url = buildWhatsAppUrl(phone, message);
  if (!url) {
    return (
      <Button size="sm" variant="outline" disabled title={`No ${label.toLowerCase()} phone saved`}>
        <MessageCircle /> {label}
      </Button>
    );
  }
  return (
    <Button size="sm" variant="whatsapp" asChild>
      <a href={url} target="_blank" rel="noopener noreferrer">
        <MessageCircle /> WhatsApp {label.toLowerCase()}
      </a>
    </Button>
  );
}

function Check({
  label,
  email,
  checked,
  onChange,
}: {
  label: string;
  email: string | null;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className={cn("flex items-center gap-2 text-sm", !email && "text-slate-400")}>
      <input
        type="checkbox"
        className="size-4 accent-indigo-600"
        checked={checked && !!email}
        disabled={!email}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="font-medium">{label}</span>
      <span className="truncate text-xs text-muted-foreground">{email ?? "no email saved"}</span>
    </label>
  );
}
