import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenCheck, CalendarCheck2, ClipboardCheck, IndianRupee, Users, Wallet } from "lucide-react";
import { PendingFeesWidget } from "@/components/dashboard/pending-fees-widget";
import { ReviewQueueWidget } from "@/components/dashboard/review-queue-widget";
import { TodaySchedule } from "@/components/dashboard/today-schedule";
import { KpiCard } from "@/components/shared/kpi-card";
import { PageHeader } from "@/components/shared/page-header";
import { APP_TIMEZONE } from "@/lib/constants";
import { requireStaff } from "@/lib/auth";
import { getStaffDashboardExtras } from "@/lib/data/academics";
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
  const { profile } = await requireStaff();
  const isAdmin = profile.role === "admin";
  const [data, extras] = await Promise.all([getDashboardData(), getStaffDashboardExtras()]);
  const upcoming = data.todaySessions.filter(
    (s) => s.status !== "cancelled" && s.status !== "completed" && new Date(s.end_datetime) > new Date(),
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader title={`${greeting()}${profile.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""} 👋`} description={formatDateInTz(new Date(), "EEEE, d MMMM yyyy")} />

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" aria-label="Summary">
        <KpiCard label="Active students" value={String(data.activeStudents)} icon={Users} tone="indigo" />
        <KpiCard
          label="Today's classes"
          value={String(data.todayClassCount)}
          hint={data.todayClassCount ? `${upcoming} still to go` : "Free day"}
          icon={CalendarCheck2}
          tone="emerald"
        />
        {isAdmin ? (
          <KpiCard
            label="Collected this month"
            value={formatINR(data.collectedThisMonth)}
            hint={monthLabel(data.month)}
            icon={IndianRupee}
            tone="amber"
          />
        ) : (
          <Link href="/homework" className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <KpiCard label="Homework to review" value={String(extras.toReview)} hint="Waiting for you" icon={BookOpenCheck} tone="amber" />
          </Link>
        )}
        {isAdmin ? (
          <KpiCard label="Pending fees" value={formatINR(data.pendingTotal)} hint="All unpaid months" icon={Wallet} tone="rose" />
        ) : (
          <Link href="/attendance" className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <KpiCard label="Attendance to mark" value={String(extras.unmarkedAttendance)} hint="Last 14 days" icon={ClipboardCheck} tone="rose" />
          </Link>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <TodaySchedule sessions={data.todaySessions} />
        </div>
        <div className="space-y-6 lg:col-span-2">
          <ReviewQueueWidget recent={extras.recent} total={extras.toReview} />
          {isAdmin && <PendingFeesWidget fees={data.pendingThisMonth} month={data.month} generated={data.monthFeesGenerated} />}
          {isAdmin && extras.unmarkedAttendance > 0 && (
            <Link href="/attendance" className="flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-sm shadow-xs transition hover:bg-slate-50">
              <span className="flex items-center gap-2 text-slate-700">
                <ClipboardCheck className="size-4 text-rose-500" /> {extras.unmarkedAttendance} past class{extras.unmarkedAttendance === 1 ? "" : "es"} need attendance
              </span>
              <span className="font-medium text-primary">Mark now</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
