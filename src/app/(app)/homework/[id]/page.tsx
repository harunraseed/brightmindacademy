import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, Download, Users } from "lucide-react";
import { HomeworkDetailActions } from "@/components/homework/homework-detail-actions";
import { SubmissionsTable } from "@/components/homework/submissions-table";
import { GradeBadge } from "@/components/shared/badges";
import { KpiCard } from "@/components/shared/kpi-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { APP_TIMEZONE } from "@/lib/constants";
import { getHomeworkDetail } from "@/lib/data/academics";
import { formatDateInTz } from "@/lib/dates";
import { formatMarks } from "@/lib/format";
import { BookOpenCheck, CheckCircle2, Clock3 } from "lucide-react";

export const metadata: Metadata = { title: "Homework" };

export default async function HomeworkDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await getHomeworkDetail(id);
  if (!data) notFound();
  const { homework: h, rows, attachment, roster } = data;
  const handed = rows.filter((r) => r.submission).length;
  const toReview = rows.filter((r) => r.submission?.status === "submitted").length;
  const approved = rows.filter((r) => r.submission?.status === "approved").length;

  return (
    <div className="space-y-5">
      <Link href="/homework" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-slate-900">
        <ArrowLeft className="size-4" /> Homework
      </Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{h.title}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <GradeBadge grade={h.grade} />
            <span>{h.board ?? "All boards"}</span>
            <span>·</span>
            <span>{h.subject}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="size-4" /> Due {formatDateInTz(h.due_at, "EEE d MMM yyyy, h:mm a", APP_TIMEZONE)}
            </span>
            {h.max_score ? <span>· out of {formatMarks(h.max_score)}</span> : null}
            {h.student_ids?.length ? <span>· {h.student_ids.length} chosen students</span> : null}
          </div>
        </div>
        <HomeworkDetailActions homework={h} roster={roster} />
      </div>

      {(h.instructions || attachment) && (
        <Card>
          <CardContent className="space-y-3 p-4 sm:p-5">
            {h.instructions && <p className="text-sm whitespace-pre-line text-slate-700">{h.instructions}</p>}
            {attachment?.url && (
              <Button asChild variant="outline" size="sm">
                <a href={attachment.url}>
                  <Download /> {attachment.name}
                </a>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Assigned" value={String(rows.length)} icon={Users} tone="indigo" />
        <KpiCard label="Handed in" value={`${handed}`} hint={rows.length ? `${Math.round((handed / rows.length) * 100)}% of the class` : undefined} icon={BookOpenCheck} tone="amber" />
        <KpiCard label="To review" value={String(toReview)} icon={Clock3} tone="rose" />
        <KpiCard label="Approved" value={String(approved)} icon={CheckCircle2} tone="emerald" />
      </section>

      <SubmissionsTable homework={h} rows={rows} />
    </div>
  );
}
