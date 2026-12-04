import type { Metadata } from "next";
import { PeriodPicker } from "@/components/reports/period-picker";
import { ReportActions } from "@/components/reports/report-actions";
import { ReportView } from "@/components/reports/report-view";
import { PageHeader } from "@/components/shared/page-header";
import { getMyReport } from "@/lib/data/portal";

export const metadata: Metadata = { title: "Reports" };

export default async function StudentReportsPage({ searchParams }: { searchParams: Promise<{ period?: string; start?: string }> }) {
  const sp = await searchParams;
  const report = await getMyReport(sp.period === "week" ? "week" : "month", sp.start);
  const p = report.period;
  return (
    <div className="space-y-5">
      <PageHeader title="My reports" description="Your weekly and monthly progress. Download the PDF or share it with your parents." />
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <PeriodPicker period={p} basePath="/student/reports" />
        <ReportActions studentId={report.student.id} studentName={report.student.full_name} type={p.type} start={p.start} viewer="student" />
      </div>
      <ReportView report={report} />
    </div>
  );
}
