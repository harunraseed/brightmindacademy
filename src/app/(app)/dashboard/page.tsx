import type { Metadata } from "next";
import { CalendarCheck2, IndianRupee, Users, Wallet } from "lucide-react";
import { PendingFeesWidget } from "@/components/dashboard/pending-fees-widget";
import { TodaySchedule } from "@/components/dashboard/today-schedule";
import { KpiCard } from "@/components/shared/kpi-card";
import { PageHeader } from "@/components/shared/page-header";
import { APP_TIMEZONE } from "@/lib/constants";
import { getDashboardData } from "@/lib/data/queries";
import { formatDateInTz, monthLabel } from "@/lib/dates";
import { formatINR } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

function greeting() {
  const hour = Number(formatDateInTz(new Date(), "H", APP_TIMEZONE));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const data = await getDashboardData();
  const upcoming = data.todaySessions.filter(
    (s) => s.status !== "cancelled" && s.status !== "completed" && new Date(s.end_datetime) > new Date(),
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader title={`${greeting()} 👋`} description={formatDateInTz(new Date(), "EEEE, d MMMM yyyy")} />

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" aria-label="Summary">
        <KpiCard label="Active students" value={String(data.activeStudents)} icon={Users} tone="indigo" />
        <KpiCard
          label="Today's classes"
          value={String(data.todayClassCount)}
          hint={data.todayClassCount ? `${upcoming} still to go` : "Free day"}
          icon={CalendarCheck2}
          tone="emerald"
        />
        <KpiCard
          label="Collected this month"
          value={formatINR(data.collectedThisMonth)}
          hint={monthLabel(data.month)}
          icon={IndianRupee}
          tone="amber"
        />
        <KpiCard
          label="Pending fees"
          value={formatINR(data.pendingTotal)}
          hint="All unpaid months"
          icon={Wallet}
          tone="rose"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <TodaySchedule sessions={data.todaySessions} />
        </div>
        <div className="lg:col-span-2">
          <PendingFeesWidget fees={data.pendingThisMonth} month={data.month} generated={data.monthFeesGenerated} />
        </div>
      </div>
    </div>
  );
}
