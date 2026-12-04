import type { Metadata } from "next";
import { TrendChart } from "@/components/charts/trend-chart";
import { BarList } from "@/components/charts/simple-charts";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getMyResults } from "@/lib/data/portal";
import { formatDateInTz } from "@/lib/dates";
import { formatMarks } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Results" };

export default async function StudentResultsPage() {
  const results = await getMyResults();
  const scored = results.filter((r) => r.percent !== null);
  const trend = [...scored].reverse().slice(-12).map((r) => ({ label: r.title, date: r.date, subject: r.subject, percent: r.percent! }));
  const bySubject = new Map<string, number[]>();
  scored.forEach((r) => bySubject.set(r.subject, [...(bySubject.get(r.subject) ?? []), r.percent!]));
  const subjects = [...bySubject.entries()]
    .map(([label, xs]) => ({ label, value: xs.reduce((a, b) => a + b, 0) / xs.length, hint: `${xs.length} tests` }))
    .sort((a, b) => b.value - a.value);
  const overall = scored.length ? scored.reduce((a, r) => a + r.percent!, 0) / scored.length : null;
  const best = scored.length ? Math.max(...scored.map((r) => r.percent!)) : null;

  return (
    <div className="space-y-5">
      <PageHeader title="Test results" description="Every test you have taken, your scores, and how you are improving." />
      {results.length === 0 ? (
        <Card>
          <EmptyState illustration="calendar" title="No test results yet" description="When your teacher enters marks, they appear here with charts." />
        </Card>
      ) : (
        <>
          <section className="grid grid-cols-3 gap-3">
            {[
              { label: "Tests taken", value: String(scored.length) },
              { label: "Average", value: overall === null ? "-" : `${Math.round(overall)}%` },
              { label: "Best score", value: best === null ? "-" : `${Math.round(best)}%` },
            ].map((k) => (
              <Card key={k.label} className="p-4">
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{k.value}</p>
              </Card>
            ))}
          </section>
          <div className="grid gap-5 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>Score trend</CardTitle>
                <CardDescription>Your last {trend.length} tests</CardDescription>
              </CardHeader>
              <CardContent>
                <TrendChart data={trend} />
              </CardContent>
            </Card>
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>By subject</CardTitle>
                <CardDescription>Average score</CardDescription>
              </CardHeader>
              <CardContent>
                <BarList data={subjects} />
              </CardContent>
            </Card>
          </div>
          <Card className="overflow-hidden">
            <ul className="divide-y">
              {results.map((r) => (
                <li key={r.test_id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{r.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.subject} · {formatDateInTz(`${r.date}T12:00:00Z`, "d MMM yyyy", "UTC")}
                      {r.remarks ? ` · “${r.remarks}”` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900 tabular-nums">{r.absent ? "Absent" : `${formatMarks(r.marks)} / ${formatMarks(r.max)}`}</p>
                    {r.percent !== null && (
                      <p className={cn("text-xs font-medium tabular-nums", r.percent >= 70 ? "text-emerald-700" : r.percent >= 50 ? "text-amber-700" : "text-rose-700")}>
                        {Math.round(r.percent)}%
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
