"use client";

import { useState, useTransition } from "react";
import { Loader2, MessageSquareQuote, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveRemarks } from "@/lib/actions/reports";
import type { PeriodType, ReportRemarks } from "@/lib/types";

/** Teacher's remarks for one report period. They appear in the PDF and the student's portal. */
export function RemarksEditor({
  studentId,
  type,
  start,
  initial,
}: {
  studentId: string;
  type: PeriodType;
  start: string;
  initial: ReportRemarks | null;
}) {
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [strengths, setStrengths] = useState(initial?.strengths ?? "");
  const [improvements, setImprovements] = useState(initial?.improvements ?? "");
  const [pending, startTransition] = useTransition();
  const dirty =
    summary !== (initial?.summary ?? "") || strengths !== (initial?.strengths ?? "") || improvements !== (initial?.improvements ?? "");

  function save() {
    startTransition(async () => {
      const res = await saveRemarks({ student_id: studentId, period_type: type, period_start: start, summary, strengths, improvements });
      if (res.ok) toast.success(res.message ?? "Saved");
      else toast.error(res.error);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquareQuote className="size-4 text-slate-400" /> Teacher&apos;s remarks
        </CardTitle>
        <CardDescription>Shown on the PDF and in the student&apos;s portal for this {type}.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="r-summary">Summary</Label>
          <Textarea id="r-summary" value={summary} maxLength={2000} onChange={(e) => setSummary(e.target.value)} placeholder="How did the student do overall?" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="r-strengths">Strengths</Label>
            <Textarea id="r-strengths" value={strengths} maxLength={1000} onChange={(e) => setStrengths(e.target.value)} placeholder="What went well" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="r-improve">To work on</Label>
            <Textarea id="r-improve" value={improvements} maxLength={1000} onChange={(e) => setImprovements(e.target.value)} placeholder="What to practise next" />
          </div>
        </div>
        <Button onClick={save} disabled={pending || !dirty}>
          {pending ? <Loader2 className="animate-spin" /> : <Save />}
          Save remarks
        </Button>
      </CardContent>
    </Card>
  );
}
