import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PeriodPicker } from "@/components/reports/period-picker";
import { RemarksEditor } from "@/components/reports/remarks-editor";
import { ReportActions } from "@/components/reports/report-actions";
import { ReportView } from "@/components/reports/report-view";
import { GradeBadge } from "@/components/shared/badges";
import { StudentAvatar } from "@/components/shared/student-avatar";
import { requireStaff } from "@/lib/auth";
import { getStudentReport } from "@/lib/data/academics";
import { isEmailConfigured } from "@/lib/email/mailer";
import { makePeriod } from "@/lib/periods";

export const metadata: Metadata = { title: "Student report" };

export default async function StudentReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ period?: string; start?: string }>;
}) {
  const [{ studentId }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(studentId)) notFound();
  const period = makePeriod(sp.period === "week" ? "week" : "month", sp.start);
  const { supabase } = await requireStaff();
  const [report, { data: contact }] = await Promise.all([
    getStudentReport(studentId, period),
    supabase.from("students").select("parent_email, student_email").eq("id", studentId).maybeSingle(),
  ]);
  if (!report) notFound();

  return (
    <div className="space-y-5">
      <Link href={`/reports?period=${period.type}&start=${period.start}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-slate-900">
        <ArrowLeft className="size-4" /> All reports
      </Link>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-3">
          <StudentAvatar name={report.student.full_name} grade={report.student.grade} className="size-12 text-sm" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{report.student.full_name}</h1>
            <div className="mt-1 flex items-center gap-2">
              <GradeBadge grade={report.student.grade} />
              <span className="text-sm text-muted-foreground">
                {report.student.board} · {period.type === "week" ? "Weekly" : "Monthly"} report
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <PeriodPicker period={period} basePath={`/reports/${studentId}`} />
          <ReportActions
            studentId={studentId}
            studentName={report.student.full_name}
            type={period.type}
            start={period.start}
            viewer="staff"
            parentEmail={contact?.parent_email}
            studentEmail={contact?.student_email}
            emailEnabled={isEmailConfigured()}
          />
        </div>
      </div>
      <ReportView
        report={report}
        remarksSlot={<RemarksEditor key={`${period.type}-${period.start}`} studentId={studentId} type={period.type} start={period.start} initial={report.remarks} />}
      />
    </div>
  );
}
