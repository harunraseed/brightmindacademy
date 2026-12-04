import type { Metadata } from "next";
import { FeesView } from "@/components/fees/fees-view";
import { PageHeader } from "@/components/shared/page-header";
import { APP_TIMEZONE } from "@/lib/constants";
import { requireAdmin } from "@/lib/auth";
import { getFeesPageData } from "@/lib/data/queries";
import { currentMonthStart, isPastMonth, monthLabel, monthOptions, normalizeMonth } from "@/lib/dates";

export const metadata: Metadata = { title: "Fee Tracker" };

export default async function FeesPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await requireAdmin();
  const { month: raw } = await searchParams;
  const month = normalizeMonth(raw) ?? currentMonthStart(APP_TIMEZONE);
  const { fees, activeStudents, stats } = await getFeesPageData(month);

  const months = monthOptions(12, 1);
  if (!months.some((m) => m.value === month)) months.push({ value: month, label: monthLabel(month) });

  return (
    <div className="space-y-5">
      <PageHeader title="Fee Tracker" description="1. Create bills for the month  ·  2. Record payments  ·  3. Remind on WhatsApp" />
      <FeesView
        key={month}
        fees={fees}
        month={month}
        monthLabel={monthLabel(month)}
        months={months}
        activeStudents={activeStudents}
        stats={stats}
        isPastMonth={isPastMonth(month)}
      />
    </div>
  );
}
