"use client";

import { useMemo, useState, useTransition } from "react";
import { Info, Loader2, ReceiptText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GradeBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { createFeeBills } from "@/lib/actions/fees";
import { formatINR } from "@/lib/format";
import type { BillableStudent, MonthClassStats } from "@/lib/types";
import { cn } from "@/lib/utils";

type PerSessionBasis = "planned" | "conducted";
const EMPTY: MonthClassStats = { planned: 0, conducted: 0, cancelled: 0 };

/**
 * "Create monthly bills": shows exactly what will be created before anything is saved.
 * A bill = what one student owes for the month. Nothing is sent to parents.
 */
export function CreateBillsDialog({
  open,
  onOpenChange,
  month,
  monthLabel,
  students,
  stats,
  billedIds,
  isPastMonth,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  month: string;
  monthLabel: string;
  students: BillableStudent[];
  stats: Record<string, MonthClassStats>;
  billedIds: string[];
  isPastMonth: boolean;
}) {
  const [basis, setBasis] = useState<PerSessionBasis>(isPastMonth ? "conducted" : "planned");
  const [markOverdue, setMarkOverdue] = useState(true);
  const [pending, startTransition] = useTransition();
  const billed = useMemo(() => new Set(billedIds), [billedIds]);
  const unbilled = students.filter((s) => !billed.has(s.id));

  const [selected, setSelected] = useState<Set<string>>(() => new Set(unbilled.map((s) => s.id)));
  const [overrides, setOverrides] = useState<Record<string, string>>({});

  const hasPerSession = unbilled.some((s) => s.fee_type === "per_session");

  function suggested(s: BillableStudent) {
    if (s.fee_type === "monthly") return s.fee_amount;
    const st = stats[s.id] ?? EMPTY;
    return s.fee_amount * (basis === "planned" ? st.planned : st.conducted);
  }
  const amountOf = (s: BillableStudent) => {
    const o = overrides[s.id];
    return o !== undefined && o !== "" && Number.isFinite(Number(o)) ? Number(o) : suggested(s);
  };

  const chosen = unbilled.filter((s) => selected.has(s.id));
  const total = chosen.reduce((sum, s) => sum + amountOf(s), 0);
  const allChecked = chosen.length === unbilled.length && unbilled.length > 0;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function submit() {
    const bad = chosen.find((s) => !(amountOf(s) >= 0));
    if (bad) return void toast.error(`Check the amount for ${bad.full_name}`);
    startTransition(async () => {
      const res = await createFeeBills({
        month,
        mark_overdue: markOverdue,
        items: chosen.map((s) => ({ student_id: s.id, amount_due: amountOf(s) })),
      });
      if (!res.ok) return void toast.error(res.error);
      const { created = 0, overdue = 0 } = res.data ?? {};
      toast.success(`${created} bill${created === 1 ? "" : "s"} created for ${monthLabel}`, {
        description: overdue ? `${overdue} unpaid bill${overdue === 1 ? "" : "s"} from earlier months marked Overdue.` : undefined,
      });
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create bills for {monthLabel}</DialogTitle>
          <DialogDescription>Check the list, adjust any amount, then create.</DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-5">
          <div className="flex gap-3 rounded-xl bg-indigo-50 p-3 text-sm text-indigo-950">
            <Info className="mt-0.5 size-4 shrink-0 text-indigo-500" />
            <div className="space-y-1">
              <p>
                A <b>bill</b> records what each student owes for {monthLabel}. It starts as <b>Pending</b>; you then
                record payments or send WhatsApp reminders from the Fee Tracker.
              </p>
              <p className="text-indigo-800/80">Nothing is sent to parents when you create bills.</p>
            </div>
          </div>

          {unbilled.length === 0 ? (
            <EmptyState
              compact
              illustration="relax"
              title="Everyone already has a bill"
              description={`All active students have a bill for ${monthLabel}. Edit amounts with "Record payment".`}
            />
          ) : (
            <>
              {hasPerSession && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Per-session students are billed for</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        { v: "planned", t: "Planned classes", d: "Classes on the calendar this month (not cancelled). Good for billing in advance." },
                        { v: "conducted", t: "Conducted classes", d: "Only classes marked Completed. Good for billing at month end." },
                      ] as const
                    ).map((o) => (
                      <button
                        key={o.v}
                        type="button"
                        onClick={() => {
                          setBasis(o.v);
                          setOverrides({});
                        }}
                        aria-pressed={basis === o.v}
                        className={cn(
                          "rounded-xl border p-3 text-left transition",
                          basis === o.v ? "border-primary ring-2 ring-primary/20" : "hover:bg-slate-50",
                        )}
                      >
                        <p className="text-sm font-medium">{o.t}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{o.d}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="overflow-hidden rounded-xl border">
                <div className="flex items-center justify-between border-b bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="size-4 accent-indigo-600"
                      checked={allChecked}
                      onChange={() => setSelected(allChecked ? new Set() : new Set(unbilled.map((s) => s.id)))}
                    />
                    STUDENT ({chosen.length}/{unbilled.length})
                  </label>
                  <span>AMOUNT</span>
                </div>
                <ul className="max-h-[40dvh] divide-y overflow-y-auto">
                  {unbilled.map((s) => {
                    const st = stats[s.id] ?? EMPTY;
                    const checked = selected.has(s.id);
                    return (
                      <li key={s.id} className={cn("flex items-center gap-3 px-3 py-2.5", !checked && "opacity-50")}>
                        <input
                          type="checkbox"
                          className="size-4 shrink-0 accent-indigo-600"
                          checked={checked}
                          onChange={() => toggle(s.id)}
                          aria-label={`Bill ${s.full_name}`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-medium">{s.full_name}</p>
                            <GradeBadge grade={s.grade} className="hidden sm:inline-flex" />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {s.fee_type === "monthly"
                              ? `Monthly fee ${formatINR(s.fee_amount)}`
                              : `${formatINR(s.fee_amount)} × ${basis === "planned" ? st.planned : st.conducted} ${basis} classes${basis === "planned" && st.estimated ? " (from weekly timetable)" : ""}`}
                            {" · "}
                            {st.conducted}/{st.planned} conducted
                          </p>
                        </div>
                        <div className="relative w-28 shrink-0">
                          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-slate-400">₹</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            disabled={!checked}
                            value={overrides[s.id] ?? String(suggested(s))}
                            onChange={(e) => setOverrides((o) => ({ ...o, [s.id]: e.target.value }))}
                            className="h-9 w-full rounded-lg border border-input bg-card pr-2 pl-6 text-right text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                            aria-label={`Amount for ${s.full_name}`}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {billedIds.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {billedIds.length} student{billedIds.length === 1 ? " already has a bill" : "s already have bills"} for {monthLabel} and{" "}
                  {billedIds.length === 1 ? "is" : "are"} not shown.
                </p>
              )}
            </>
          )}

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-indigo-600"
              checked={markOverdue}
              onChange={(e) => setMarkOverdue(e.target.checked)}
            />
            <span>
              Also mark unpaid bills from <b>earlier months</b> as <b>Overdue</b>
            </span>
          </label>
        </DialogBody>

        <DialogFooter className="sm:items-center sm:justify-between">
          <p className="hidden text-sm text-slate-600 sm:block">
            Total: <b className="tabular-nums">{formatINR(total)}</b>
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={pending || chosen.length === 0} variant="brand">
              {pending ? <Loader2 className="animate-spin" /> : <ReceiptText />}
              Create {chosen.length} bill{chosen.length === 1 ? "" : "s"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
