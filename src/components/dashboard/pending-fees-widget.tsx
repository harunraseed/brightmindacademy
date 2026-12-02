"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FeeStatusBadge, GradeBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { WhatsAppReminderButton } from "@/components/shared/whatsapp-button";
import { markFeePaid } from "@/lib/actions/fees";
import { monthLabel } from "@/lib/dates";
import { formatINR } from "@/lib/format";
import type { FeeWithStudent } from "@/lib/types";

export function PendingFeesWidget({
  fees,
  month,
  generated,
}: {
  fees: FeeWithStudent[];
  month: string;
  generated: boolean;
}) {
  const label = monthLabel(month);
  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-center justify-between border-b">
        <div>
          <CardTitle>Pending fees</CardTitle>
          <CardDescription>{label}</CardDescription>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/fees">All fees</Link>
        </Button>
      </CardHeader>
      {!generated ? (
        <EmptyState
          compact
          illustration="fees"
          title={`No bills created for ${label}`}
          description="Open the Fee Tracker and click Create bills to bill this month."
          action={
            <Button asChild size="sm">
              <Link href="/fees">Go to Fee Tracker</Link>
            </Button>
          }
        />
      ) : fees.length === 0 ? (
        <EmptyState compact illustration="relax" title="All fees collected" description={`Everyone has paid for ${label}.`} />
      ) : (
        <ul className="max-h-[460px] divide-y overflow-y-auto">
          {fees.map((f) => (
            <PendingFeeRow key={f.id} fee={f} label={label} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function PendingFeeRow({ fee, label }: { fee: FeeWithStudent; label: string }) {
  const [pending, startTransition] = useTransition();
  const balance = Math.max(0, fee.amount_due - fee.amount_paid);

  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium text-slate-900">{fee.student?.full_name}</p>
          {fee.student && <GradeBadge grade={fee.student.grade} className="hidden sm:inline-flex" />}
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-700 tabular-nums">{formatINR(balance)}</span>
          <FeeStatusBadge status={fee.status} />
        </div>
      </div>
      <WhatsAppReminderButton
        iconOnly
        phone={fee.student?.parent_phone}
        studentName={fee.student?.full_name ?? "your child"}
        monthLabel={label}
        balance={balance}
      />
      <Button
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await markFeePaid(fee.id);
            if (res.ok) toast.success(`${fee.student?.full_name ?? "Fee"} marked as paid`);
            else toast.error(res.error);
          })
        }
      >
        {pending ? <Loader2 className="animate-spin" /> : <Check />}
        Mark Paid
      </Button>
    </li>
  );
}
