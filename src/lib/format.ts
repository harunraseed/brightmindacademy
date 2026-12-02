// Pure helpers with no app imports, so they can be unit tested with `node --test`.

export type FeeStatusValue = "paid" | "pending" | "partial" | "overdue";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatINR(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  return inrFormatter.format(Number.isFinite(n) ? n : 0);
}

/** "17:30:00" or "17:30" -> "5:30 PM" */
export function formatClockTime(time: string): string {
  const [hStr, mStr = "00"] = time.split(":");
  const h = Number(hStr);
  if (!Number.isFinite(h)) return time;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr.padStart(2, "0")} ${suffix}`;
}

/** Turns any Indian / international number into the digits-only form wa.me expects. */
export function toWhatsAppNumber(phone: string | null | undefined, defaultCountryCode = "91"): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;
  if (trimmed.startsWith("+")) return digits.length >= 8 ? digits : null;
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = defaultCountryCode + digits.slice(1);
  else if (digits.length === 10) digits = defaultCountryCode + digits;
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

export function buildFeeReminderMessage(opts: {
  studentName: string;
  monthLabel: string;
  balance: number;
  academyName?: string;
}): string {
  const academy = opts.academyName ?? "BrightMind Academy";
  return [
    `Hello! 🙏`,
    ``,
    `This is a gentle reminder from *${academy}* that the tuition fee of *${formatINR(opts.balance)}* for *${opts.studentName}* for *${opts.monthLabel}* is pending.`,
    ``,
    `You can pay via UPI or bank transfer at your convenience. If you have already paid, please ignore this message and kindly share the payment screenshot.`,
    ``,
    `Thank you for your continued trust!`,
    `- ${academy}`,
  ].join("\n");
}

export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string | null {
  const number = toWhatsAppNumber(phone);
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/** Works out the natural status of a fee record from the amounts. */
export function deriveFeeStatus(amountDue: number, amountPaid: number, isPastMonth: boolean): FeeStatusValue {
  if (amountPaid >= amountDue) return "paid";
  if (isPastMonth) return "overdue";
  return amountPaid > 0 ? "partial" : "pending";
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function isValidMeetLink(link: string): boolean {
  try {
    const url = new URL(link);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

/** 45 -> "45 min", 60 -> "1 hr", 90 -> "1 hr 30 min" */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} hr ${m} min` : `${h} hr${h > 1 ? "s" : ""}`;
}

/** WhatsApp / email text for one class. */
export function buildClassMessage(opts: {
  studentName: string;
  subject: string;
  when: string;
  studentWhen?: string;
  link?: string | null;
  cancelled?: boolean;
  academyName?: string;
}): string {
  const academy = opts.academyName ?? "BrightMind Academy";
  if (opts.cancelled) {
    return [
      `Hello! This is ${academy}.`,
      ``,
      `The *${opts.subject}* class for *${opts.studentName}* on *${opts.when}* is cancelled.${opts.studentWhen ? ` (${opts.studentWhen})` : ""}`,
      `We will share the next class details soon. Thank you!`,
    ].join("\n");
  }
  return [
    `Hello! Class details from ${academy} 📚`,
    ``,
    `Student: *${opts.studentName}*`,
    `Subject: *${opts.subject}*`,
    `When: *${opts.when}*${opts.studentWhen ? `\nYour time: *${opts.studentWhen}*` : ""}`,
    opts.link ? `Join Google Meet: ${opts.link}` : `The Google Meet link will be shared before class.`,
    ``,
    `See you in class!`,
  ].join("\n");
}
