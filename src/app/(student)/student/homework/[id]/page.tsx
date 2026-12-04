import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, Download, History, MessageSquareText } from "lucide-react";
import { PhotoViewer } from "@/components/homework/photo-viewer";
import { HomeworkStateBadge } from "@/components/shared/badges";
import { PhotoUploader } from "@/components/student/photo-uploader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_TIMEZONE, HOMEWORK_STATE_STYLES } from "@/lib/constants";
import { getMyHomeworkDetail } from "@/lib/data/portal";
import { formatDateInTz } from "@/lib/dates";
import { formatMarks } from "@/lib/format";

export const metadata: Metadata = { title: "Homework" };

export default async function StudentHomeworkDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await getMyHomeworkDetail(id);
  if (!data) notFound();
  const { homework: h, attachment, studentId } = data;
  const sub = h.submission;
  const canSubmit = h.state !== "approved" && h.state !== "submitted";
  const canReplace = h.state === "submitted";

  return (
    <div className="space-y-5">
      <Link href="/student/homework" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-slate-900">
        <ArrowLeft className="size-4" /> Homework
      </Link>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{h.title}</h1>
          <HomeworkStateBadge state={h.state} late={h.late} />
        </div>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>{h.subject}</span>
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="size-4" /> Due {formatDateInTz(h.due_at, "EEEE d MMM, h:mm a", APP_TIMEZONE)}
          </span>
          {h.max_score ? <span>Out of {formatMarks(h.max_score)}</span> : null}
        </p>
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

      {sub && (sub.teacher_comment || sub.score != null) && (
        <Card className={h.state === "approved" ? "border-emerald-200 bg-emerald-50/40" : "border-amber-200 bg-amber-50/40"}>
          <CardContent className="flex gap-3 p-4 sm:p-5">
            <MessageSquareText className="mt-0.5 size-5 shrink-0 text-brand" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-slate-900">
                Teacher&apos;s feedback · {HOMEWORK_STATE_STYLES[h.state].label}
                {sub.score != null && ` · ${formatMarks(sub.score)}${h.max_score ? `/${formatMarks(h.max_score)}` : ""}`}
              </p>
              {sub.teacher_comment && <p className="whitespace-pre-line text-slate-700">{sub.teacher_comment}</p>}
            </div>
          </CardContent>
        </Card>
      )}

      {canSubmit && (
        <Card>
          <CardHeader>
            <CardTitle>{sub ? "Hand in again" : "Hand in your work"}</CardTitle>
          </CardHeader>
          <CardContent>
            <PhotoUploader homeworkId={h.id} studentId={studentId} resubmit={Boolean(sub)} />
          </CardContent>
        </Card>
      )}

      {sub && sub.files && sub.files.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>What you handed in</CardTitle>
            <p className="text-sm text-muted-foreground">
              Attempt {sub.attempt} · {formatDateInTz(sub.submitted_at, "d MMM, h:mm a", APP_TIMEZONE)}
              {h.late ? " · after the due time" : ""}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <PhotoViewer files={sub.files} className="max-w-2xl" />
            {sub.note && <p className="text-sm text-slate-600">Your note: {sub.note}</p>}
            {canReplace && (
              <details className="rounded-lg border p-3">
                <summary className="cursor-pointer text-sm font-medium text-slate-800">Made a mistake? Replace your photos</summary>
                <div className="pt-3">
                  <PhotoUploader homeworkId={h.id} studentId={studentId} resubmit />
                </div>
              </details>
            )}
          </CardContent>
        </Card>
      )}

      {sub && sub.history.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="size-4 text-slate-400" /> Earlier attempts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {[...sub.history].reverse().map((a) => (
              <div key={a.attempt} className="rounded-lg border px-3 py-2 text-sm">
                <p className="font-medium text-slate-800">
                  Attempt {a.attempt} · {HOMEWORK_STATE_STYLES[a.status]?.label ?? a.status}
                </p>
                {a.teacher_comment && <p className="text-muted-foreground">“{a.teacher_comment}”</p>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
