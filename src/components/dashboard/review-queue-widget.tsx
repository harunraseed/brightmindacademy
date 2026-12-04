import Link from "next/link";
import { BookOpenCheck, ChevronRight } from "lucide-react";
import { GradeBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_TIMEZONE } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import type { getStaffDashboardExtras } from "@/lib/data/academics";

type Extras = Awaited<ReturnType<typeof getStaffDashboardExtras>>;

export function ReviewQueueWidget({ recent, total }: { recent: Extras["recent"]; total: number }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-center justify-between border-b">
        <CardTitle className="flex items-center gap-2">
          <BookOpenCheck className="size-4 text-slate-400" /> Homework to review
        </CardTitle>
        <Button asChild variant="ghost" size="sm">
          <Link href="/homework">
            All <ChevronRight />
          </Link>
        </Button>
      </CardHeader>
      {recent.length === 0 ? (
        <EmptyState illustration="relax" title="All reviewed" description="New submissions appear here." compact />
      ) : (
        <ul className="divide-y">
          {recent.map((r) => (
            <li key={r.id}>
              <Link href={`/homework/${r.homework_id}`} className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-slate-50 sm:px-5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{r.student?.full_name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {r.homework?.title} · {formatDateInTz(r.submitted_at, "d MMM, h:mm a", APP_TIMEZONE)}
                    {r.attempt > 1 ? ` · attempt ${r.attempt}` : ""}
                  </p>
                </div>
                {r.student && <GradeBadge grade={r.student.grade} />}
              </Link>
            </li>
          ))}
          {total > recent.length && <li className="px-5 py-2.5 text-center text-xs text-muted-foreground">+{total - recent.length} more</li>}
        </ul>
      )}
    </Card>
  );
}
