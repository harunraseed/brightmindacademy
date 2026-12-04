"use client";

import { useState, useTransition } from "react";
import { Copy, Download, FileText, Loader2, Mail, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createReportShareLink, emailReport } from "@/lib/actions/reports";
import type { PeriodType } from "@/lib/types";

/**
 * Download / share a weekly or monthly report.
 * Staff: download, email parent, WhatsApp parent or student, share the PDF file.
 * Students: download and share their own report.
 */
export function ReportActions({
  studentId,
  studentName,
  type,
  start,
  viewer,
  parentEmail,
  studentEmail,
  emailEnabled,
}: {
  studentId: string;
  studentName: string;
  type: PeriodType;
  start: string;
  viewer: "staff" | "student";
  parentEmail?: string | null;
  studentEmail?: string | null;
  emailEnabled?: boolean;
}) {
  const [busy, startBusy] = useTransition();
  const [emailOpen, setEmailOpen] = useState(false);
  const pdfUrl = `/api/reports/pdf?student=${studentId}&type=${type}&start=${start}`;

  function shareLink(kind: "parent" | "student" | "copy") {
    startBusy(async () => {
      const res = await createReportShareLink({ student_id: studentId, type, start });
      if (!res.ok || !res.data) return void toast.error(res.ok ? "Could not create the link." : res.error);
      if (kind === "copy") {
        await navigator.clipboard.writeText(res.data.message).catch(() => undefined);
        return void toast.success("Message with a 7-day link copied. Paste it in WhatsApp or SMS.");
      }
      const wa = kind === "parent" ? res.data.whatsappParent : res.data.whatsappStudent;
      if (!wa) return void toast.error(`No valid ${kind} phone number. Add it on the student's profile.`);
      window.open(wa, "_blank", "noopener,noreferrer");
    });
  }

  /** On phones: share the actual PDF file to WhatsApp, Gmail, etc. */
  function shareFile() {
    startBusy(async () => {
      try {
        const res = await fetch(pdfUrl, { credentials: "same-origin" });
        if (!res.ok) throw new Error();
        const blob = await res.blob();
        const name = `${studentName.replace(/[^A-Za-z0-9]+/g, "-")}-${type === "week" ? "weekly" : "monthly"}-report-${start}.pdf`;
        const file = new File([blob], name, { type: "application/pdf" });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: `${studentName} progress report` });
        } else {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = name;
          a.click();
          URL.revokeObjectURL(a.href);
          toast.message("Your browser cannot share files directly, so the PDF was downloaded instead.");
        }
      } catch (e) {
        if ((e as Error)?.name !== "AbortError") toast.error("Could not prepare the PDF. Try again.");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline">
        <a href={pdfUrl} target="_blank" rel="noopener">
          <FileText /> View PDF
        </a>
      </Button>
      <Button asChild>
        <a href={`${pdfUrl}&download=1`}>
          <Download /> Download
        </a>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="whatsapp" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Share2 />} Share
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          {viewer === "staff" && (
            <>
              <DropdownMenuItem onSelect={() => shareLink("parent")}>
                <MessageCircle /> WhatsApp parent (link)
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => shareLink("student")}>
                <MessageCircle /> WhatsApp student (link)
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setEmailOpen(true)}>
                <Mail /> Email PDF…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem onSelect={shareFile}>
            <Share2 /> Share PDF file (phone)
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => shareLink("copy")}>
            <Copy /> Copy message with link
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {viewer === "staff" && (
        <EmailReportDialog
          open={emailOpen}
          onOpenChange={setEmailOpen}
          studentId={studentId}
          type={type}
          start={start}
          parentEmail={parentEmail}
          studentEmail={studentEmail}
          emailEnabled={Boolean(emailEnabled)}
        />
      )}
    </div>
  );
}

function EmailReportDialog({
  open,
  onOpenChange,
  studentId,
  type,
  start,
  parentEmail,
  studentEmail,
  emailEnabled,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  studentId: string;
  type: PeriodType;
  start: string;
  parentEmail?: string | null;
  studentEmail?: string | null;
  emailEnabled: boolean;
}) {
  const [parent, setParent] = useState(Boolean(parentEmail));
  const [student, setStudent] = useState(false);
  const [others, setOthers] = useState("");
  const [pending, startTransition] = useTransition();

  function send() {
    startTransition(async () => {
      const res = await emailReport({
        student_id: studentId,
        type,
        start,
        parent,
        student,
        others: others
          .split(/[\s,;]+/)
          .map((s) => s.trim())
          .filter(Boolean),
      });
      if (res.ok) {
        toast.success(res.message ?? "Report sent");
        onOpenChange(false);
      } else toast.error(res.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Email the report</DialogTitle>
          <DialogDescription>The PDF is attached to a branded email from your academy address.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          {!emailEnabled && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Email is not set up yet. Add the SMTP settings from the README.</p>
          )}
          <label className="flex items-start gap-3 rounded-lg border p-3">
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={parent} disabled={!parentEmail} onChange={(e) => setParent(e.target.checked)} />
            <span className="text-sm">
              <span className="font-medium text-slate-900">Parent</span>
              <span className="block text-muted-foreground">{parentEmail || "No parent email on the profile"}</span>
            </span>
          </label>
          <label className="flex items-start gap-3 rounded-lg border p-3">
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={student} disabled={!studentEmail} onChange={(e) => setStudent(e.target.checked)} />
            <span className="text-sm">
              <span className="font-medium text-slate-900">Student</span>
              <span className="block text-muted-foreground">{studentEmail || "No student email on the profile"}</span>
            </span>
          </label>
          <div className="space-y-1.5">
            <Label htmlFor="others">Other emails (optional)</Label>
            <Input id="others" value={others} onChange={(e) => setOthers(e.target.value)} placeholder="name@example.com, another@example.com" />
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={send} disabled={pending || !emailEnabled}>
            {pending && <Loader2 className="animate-spin" />}
            Send email
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
