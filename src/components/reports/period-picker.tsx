import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isFuturePeriod, shiftPeriod, type Period } from "@/lib/periods";
import { cn } from "@/lib/utils";

/** Week / Month switch with previous / next. Works with plain links, so it is fast and shareable. */
export function PeriodPicker({ period, basePath, extra = {} }: { period: Period; basePath: string; extra?: Record<string, string> }) {
  const href = (type: string, start: string) => {
    const q = new URLSearchParams({ ...extra, period: type, start });
    return `${basePath}?${q.toString()}`;
  };
  const prev = shiftPeriod(period, -1);
  const next = shiftPeriod(period, 1);
  const nextDisabled = isFuturePeriod(next);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-lg border bg-card p-0.5 shadow-xs" role="tablist" aria-label="Report period">
        {(["week", "month"] as const).map((t) => (
          <Link
            key={t}
            href={href(t, period.start)}
            role="tab"
            aria-selected={period.type === t}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition",
              period.type === t ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-100",
            )}
          >
            {t === "week" ? "Weekly" : "Monthly"}
          </Link>
        ))}
      </div>
      <div className="inline-flex items-center gap-1">
        <Button asChild variant="outline" size="icon-sm" aria-label="Previous">
          <Link href={href(prev.type, prev.start)}>
            <ChevronLeft />
          </Link>
        </Button>
        <span className="min-w-36 text-center text-sm font-medium text-slate-800">{period.label}</span>
        {nextDisabled ? (
          <Button variant="outline" size="icon-sm" disabled aria-label="Next">
            <ChevronRight />
          </Button>
        ) : (
          <Button asChild variant="outline" size="icon-sm" aria-label="Next">
            <Link href={href(next.type, next.start)}>
              <ChevronRight />
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
