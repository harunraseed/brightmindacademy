"use client";

import { useEffect, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { IndianRupee, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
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
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { recordPayment } from "@/lib/actions/fees";
import { FEE_STATUS_STYLES, PAYMENT_METHODS } from "@/lib/constants";
import { todayISODate } from "@/lib/dates";
import { formatINR } from "@/lib/format";
import type { FeeWithStudent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { paymentSchema } from "@/lib/validation";

type In = z.input<typeof paymentSchema>;
type Out = z.output<typeof paymentSchema>;

export function RecordPaymentDialog({
  fee,
  monthLabel,
  open,
  onOpenChange,
}: {
  fee: FeeWithStudent | null;
  monthLabel: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [pending, startTransition] = useTransition();
  const { register, control, handleSubmit, reset, setValue, formState } = useForm<In, unknown, Out>({
    resolver: zodResolver(paymentSchema),
  });
  const errors = formState.errors;

  useEffect(() => {
    if (open && fee) {
      reset({
        id: fee.id,
        amount_due: fee.amount_due,
        amount_paid: fee.amount_paid > 0 ? fee.amount_paid : fee.amount_due,
        paid_date: fee.paid_date ?? todayISODate(),
        payment_method: fee.payment_method ?? "UPI",
        status: "auto",
      });
    }
  }, [open, fee, reset]);

  const due = Number(useWatch({ control, name: "amount_due" }) ?? 0);
  const paid = Number(useWatch({ control, name: "amount_paid" }) ?? 0);
  const balance = Math.max(0, due - paid);

  const onSubmit = handleSubmit((values) =>
    startTransition(async () => {
      const res = await recordPayment(values);
      if (res.ok) {
        toast.success("Payment saved");
        onOpenChange(false);
      } else toast.error(res.error);
    }),
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
          <DialogDescription>
            {fee?.student?.full_name} · {monthLabel}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount due" htmlFor="amount_due" error={errors.amount_due?.message}>
              <MoneyInput id="amount_due" {...register("amount_due")} />
            </Field>
            <Field label="Total paid so far" htmlFor="amount_paid" error={errors.amount_paid?.message}>
              <MoneyInput id="amount_paid" {...register("amount_paid")} autoFocus />
            </Field>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button type="button" size="sm" variant="secondary" onClick={() => setValue("amount_paid", due)}>
                Full amount
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => setValue("amount_paid", Math.round(due / 2))}>
                Half
              </Button>
              <p className={cn("ml-auto self-center text-sm", balance ? "text-amber-700" : "text-emerald-700")}>
                {balance ? `Balance ${formatINR(balance)}` : "Fully paid"}
              </p>
            </div>
            <Field label="Payment date" htmlFor="paid_date" error={errors.paid_date?.message}>
              <Input id="paid_date" type="date" max={todayISODate()} {...register("paid_date")} />
            </Field>
            <Field label="Method">
              <Controller
                control={control}
                name="payment_method"
                render={({ field }) => (
                  <div className="grid grid-cols-3 gap-1.5">
                    {PAYMENT_METHODS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={field.value === m}
                        onClick={() => field.onChange(m)}
                        className={cn(
                          "h-10 rounded-lg border px-1 text-xs font-medium text-slate-600 transition sm:h-9",
                          field.value === m && "border-primary bg-primary text-white",
                        )}
                      >
                        {m === "Bank Transfer" ? "Bank" : m}
                      </button>
                    ))}
                  </div>
                )}
              />
            </Field>
            <Field label="Status" hint="Automatic works it out from the amounts" className="sm:col-span-2">
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="sm:max-w-60">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Automatic</SelectItem>
                      {(["paid", "partial", "pending", "overdue"] as const).map((s) => (
                        <SelectItem key={s} value={s}>
                          {FEE_STATUS_STYLES[s].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              Save payment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MoneyInput(props: React.ComponentProps<typeof Input>) {
  return (
    <div className="relative">
      <IndianRupee className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
      <Input type="number" inputMode="decimal" min={0} step="any" className="pl-8 tabular-nums" {...props} />
    </div>
  );
}
