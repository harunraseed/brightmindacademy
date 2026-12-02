"use client";

import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/constants";
import { buildFeeReminderMessage, buildWhatsAppUrl } from "@/lib/format";

export function WhatsAppReminderButton({
  phone,
  studentName,
  monthLabel,
  balance,
  size = "sm",
  iconOnly,
}: {
  phone: string | null | undefined;
  studentName: string;
  monthLabel: string;
  balance: number;
  size?: "sm" | "icon-sm" | "default";
  iconOnly?: boolean;
}) {
  const url = buildWhatsAppUrl(
    phone,
    buildFeeReminderMessage({ studentName, monthLabel, balance, academyName: APP_NAME }),
  );

  if (!url) {
    return (
      <Button
        size={iconOnly ? "icon-sm" : size}
        variant="outline"
        title="Add a parent phone number to send reminders"
        onClick={() => toast.error(`No valid parent phone number for ${studentName}. Edit the student to add one.`)}
      >
        <MessageCircle />
        {!iconOnly && "Remind"}
      </Button>
    );
  }

  return (
    <Button asChild size={iconOnly ? "icon-sm" : size} variant="whatsapp" title="Send WhatsApp reminder">
      <a href={url} target="_blank" rel="noopener noreferrer">
        <MessageCircle />
        {!iconOnly && <span>Remind</span>}
        {iconOnly && <span className="sr-only">Send WhatsApp reminder</span>}
      </a>
    </Button>
  );
}
