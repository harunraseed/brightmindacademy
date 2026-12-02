"use client";

import { useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Check, Loader2, MoreHorizontal, Receipt, ReceiptText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FeeStatusBadge, GradeBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { StudentAvatar } from "@/components/shared/student-avatar";
import { WhatsAppReminderButton } from "@/components/shared/whatsapp-button";
import { deleteFeeRecord, markFeePaid, updateFeeStatus } from "@/lib/actions/fees";
import { FEE_STATUSES, FEE_STATUS_STYLES } from "@/lib/constants";
import { formatDateInTz } from "@/lib/dates";
import { formatINR } from "@/lib/format";
import type { BillableStudent, FeeStatus, FeeWithStudent, MonthClassStats } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CreateBillsDialog } from "./create-bills-dialog";
import { RecordPaymentDialog } from "./record-payment-dialog";

type Tab = "all" | "unpaid" | FeeStatus;

export function FeesView({
  fees,
  month,
  monthLabel,
  months,
  activeStudents,
  stats,
  isPastMonth,
}: {
  fees: FeeWithStudent[];
  month: string;
  monthLabel: string;
  months: { value: string; label: string }[];
  activeStudents: BillableStudent[];
  stats: Record<string, MonthClassStats>;
  isPastMonth: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [navigating, startNav] = useTransition();
  const [billsOpen, setBillsOpen] = useState(false);
  const [billsKey, setBillsKey] = useState(0);
  const [tab, setTab] = useState<Tab>("all");
  const [paying, setPaying] = useState<FeeWithStudent | null>(null);
  const [deleting, setDeleting] = useState<FeeWithStudent | null>(null);

  const totals = useMemo(() => {
    const due = fees.reduce((s, f) => s + f.amount_due, 0);
    const paid = fees.reduce((s, f) => s + f.amount_paid, 0);
    return {
      due,
      paid,
      outstanding: fees.reduce((s, f) => s + (f.status === "paid" ? 0 : Math.max(0, f.amount_due - f.amount_paid)), 0),
      paidCount: fees.filter((f) => f.status === "paid").length,
    };
  }, [fees]);

  const filtered = fees.filter((f) =>
    tab === "all" ? true : tab === "unpaid" ? f.status !== "paid" : f.status === tab,
  );

  const billedIds = fees.map((f) => f.student_id);
  const missing = activeStudents.filter((s) => !billedIds.includes(s.id)).length;

  function changeMonth(value: string) {
    startNav(() => router.push(`${pathname}?month=${value.slice(0, 7)}`));
  }

  function openBills() {
    setBillsKey((k) => k + 1);
    setBillsOpen(true);
  }

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Select value={month} onValueChange={changeMonth}>
            <SelectTrigger className="w-full sm:w-52" aria-label="Billing month">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {months.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {navigating && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
        </div>
        <div className="flex flex-col items-stretch gap-1 sm:items-end">
          <Button onClick={openBills} disabled={activeStudents.length === 0} variant="brand">
            <ReceiptText />
            Create bills for {monthLabel}
          </Button>
          <p className="text-xs text-muted-foreground">
            {missing > 0 ? `${missing} active student${missing === 1 ? "" : "s"} not billed yet` : "All active students are billed"}
          </p>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Billed" value={formatINR(totals.due)} />
        <Stat label="Collected" value={formatINR(totals.paid)} tone="emerald" />
        <Stat label="Outstanding" value={formatINR(totals.outstanding)} tone="rose" />
        <Stat label="Paid" value={`${totals.paidCount} / ${fees.length}`} hint="bills" />
      </div>

      {fees.length > 0 && missing > 0 && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {missing} active student{missing > 1 ? "s have" : " has"} no bill for {monthLabel} yet (for example, a new
          student). Click <strong>Create bills</strong> to add {missing > 1 ? "them" : "it"}. Existing bills are not changed.
        </p>
      )}

      {fees.length === 0 ? (
        <Card>
          <EmptyState
            illustration="fees"
            title={`No bills for ${monthLabel} yet`}
            description={
              activeStudents.length
                ? `Step 1: create a bill for each of your ${activeStudents.length} active students (you can check and edit every amount first). Step 2: record payments as they come in.`
                : "Add active students first, then create their monthly bills here."
            }
            action={
              activeStudents.length ? (
                <Button onClick={openBills} variant="brand">
                  <ReceiptText />
                  Create bills for {monthLabel}
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
            <TabsList className="w-full justify-start sm:w-auto">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="unpaid">Unpaid</TabsTrigger>
              {FEE_STATUSES.map((s) => (
                <TabsTrigger key={s} value={s}>
                  {FEE_STATUS_STYLES[s].label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState compact illustration="relax" title="Nothing here" description="No fee records match this filter." />
            </Card>
          ) : (
            <>
              {/* Desktop table */}
              <Card className="hidden overflow-hidden lg:block">
                <table className="w-full text-sm">
                  <thead className="border-b bg-slate-50/80 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
                    <tr>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-3 py-3 text-right">Due</th>
                      <th className="px-3 py-3 text-right">Paid</th>
                      <th className="px-3 py-3 text-right">Balance</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Paid on</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filtered.map((f) => (
                      <tr key={f.id} className="transition hover:bg-slate-50/60">
                        <td className="px-5 py-3">
                          <StudentCell fee={f} stats={stats[f.student_id]} />
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{formatINR(f.amount_due)}</td>
                        <td className="px-3 py-3 text-right text-emerald-700 tabular-nums">{formatINR(f.amount_paid)}</td>
                        <td className="px-3 py-3 text-right font-medium tabular-nums">
                          {formatINR(Math.max(0, f.amount_due - f.amount_paid))}
                        </td>
                        <td className="px-3 py-3">
                          <StatusToggle fee={f} />
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          <PaidOn fee={f} />
                        </td>
                        <td className="px-5 py-3">
                          <RowActions fee={f} monthLabel={monthLabel} onPay={setPaying} onDelete={setDeleting} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>

              {/* Phone + tablet cards */}
              <ul className="grid gap-3 md:grid-cols-2 lg:hidden">
                {filtered.map((f) => (
                  <li key={f.id}>
                    <Card className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <StudentCell fee={f} stats={stats[f.student_id]} />
                        <StatusToggle fee={f} />
                      </div>
                      <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-center">
                        <Amount label="Due" value={f.amount_due} />
                        <Amount label="Paid" value={f.amount_paid} className="text-emerald-700" />
                        <Amount label="Balance" value={Math.max(0, f.amount_due - f.amount_paid)} className="font-semibold" />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground">
                          <PaidOn fee={f} />
                        </span>
                        <RowActions fee={f} monthLabel={monthLabel} onPay={setPaying} onDelete={setDeleting} />
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <CreateBillsDialog
        key={billsKey}
        open={billsOpen}
        onOpenChange={setBillsOpen}
        month={month}
        monthLabel={monthLabel}
        students={activeStudents}
        stats={stats}
        billedIds={billedIds}
        isPastMonth={isPastMonth}
      />
      <RecordPaymentDialog
        fee={paying}
        monthLabel={monthLabel}
        open={!!paying}
        onOpenChange={(o) => !o && setPaying(null)}
      />
      <DeleteFeeDialog fee={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "emerald" | "rose" }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 truncate text-xl font-semibold tracking-tight tabular-nums",
          tone === "emerald" && "text-emerald-700",
          tone === "rose" && "text-rose-700",
        )}
      >
        {value} {hint && <span className="text-xs font-normal text-muted-foreground">{hint}</span>}
      </p>
    </Card>
  );
}

function Amount({ label, value, className }: { label: string; value: number; className?: string }) {
  return (
    <div>
      <p className="text-[11px] text-muted-foreground uppercase">{label}</p>
      <p className={cn("text-sm tabular-nums", className)}>{formatINR(value)}</p>
    </div>
  );
}

function StudentCell({ fee, stats }: { fee: FeeWithStudent; stats?: MonthClassStats }) {
  const s = fee.student;
  if (!s) return <span className="text-slate-400">Deleted student</span>;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <StudentAvatar name={s.full_name} grade={s.grade} />
      <div className="min-w-0">
        <p className="truncate font-medium text-slate-900">{s.full_name}</p>
        <div className="mt-0.5 flex items-center gap-1.5">
          <GradeBadge grade={s.grade} />
          <span className="text-xs text-slate-500">{s.fee_type === "monthly" ? "Monthly" : "Per session"}</span>
          <span
            className="text-xs text-slate-500 tabular-nums"
            title={`${stats?.conducted ?? 0} conducted of ${stats?.planned ?? 0} planned classes this month`}
          >
            · {stats?.conducted ?? 0}/{stats?.planned ?? 0} classes
          </span>
        </div>
      </div>
    </div>
  );
}

function PaidOn({ fee }: { fee: FeeWithStudent }) {
  if (!fee.paid_date || fee.amount_paid <= 0) return <>—</>;
  return (
    <>
      {formatDateInTz(`${fee.paid_date}T12:00:00Z`, "d MMM")}
      {fee.payment_method && ` · ${fee.payment_method}`}
    </>
  );
}

function StatusToggle({ fee }: { fee: FeeWithStudent }) {
  const [pending, start] = useTransition();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={pending}>
        <button className="inline-flex items-center gap-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Change status">
          <FeeStatusBadge status={fee.status} className="cursor-pointer" />
          {pending && <Loader2 className="size-3 animate-spin text-muted-foreground" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuLabel>Set status</DropdownMenuLabel>
        {FEE_STATUSES.map((s) => (
          <DropdownMenuItem
            key={s}
            disabled={s === fee.status}
            onSelect={() =>
              start(async () => {
                const res = await updateFeeStatus(fee.id, s);
                if (res.ok) toast.success(`Marked as ${FEE_STATUS_STYLES[s].label.toLowerCase()}`);
                else toast.error(res.error);
              })
            }
          >
            <FeeStatusBadge status={s} />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function RowActions({
  fee,
  monthLabel,
  onPay,
  onDelete,
}: {
  fee: FeeWithStudent;
  monthLabel: string;
  onPay: (f: FeeWithStudent) => void;
  onDelete: (f: FeeWithStudent) => void;
}) {
  const [pending, start] = useTransition();
  const unpaid = fee.status !== "paid";
  return (
    <div className="flex items-center justify-end gap-1.5">
      {unpaid && (
        <WhatsAppReminderButton
          phone={fee.student?.parent_phone}
          studentName={fee.student?.full_name ?? "your child"}
          monthLabel={monthLabel}
          balance={Math.max(0, fee.amount_due - fee.amount_paid)}
        />
      )}
      {unpaid && (
        <Button
          size="sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await markFeePaid(fee.id);
              if (res.ok) toast.success(`${fee.student?.full_name ?? "Fee"} marked as paid`);
              else toast.error(res.error);
            })
          }
        >
          {pending ? <Loader2 className="animate-spin" /> : <Check />}
          <span className="hidden sm:inline">Mark Paid</span>
          <span className="sm:hidden">Paid</span>
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="More actions">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => onPay(fee)}>
            <Receipt /> Record payment
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(fee)}>
            <Trash2 /> Delete record
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function DeleteFeeDialog({ fee, onClose }: { fee: FeeWithStudent | null; onClose: () => void }) {
  const [pending, start] = useTransition();
  return (
    <AlertDialog open={!!fee} onOpenChange={(o) => !o && !pending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this fee record?</AlertDialogTitle>
          <AlertDialogDescription>
            The record for {fee?.student?.full_name} will be removed. You can create it again with Generate Monthly
            Fees.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={pending}
            onClick={(e) => {
              e.preventDefault();
              if (!fee) return;
              start(async () => {
                const res = await deleteFeeRecord(fee.id);
                if (res.ok) toast.success("Fee record deleted");
                else toast.error(res.error);
                onClose();
              });
            }}
          >
            {pending && <Loader2 className="animate-spin" />}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
