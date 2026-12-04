import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { LOGO_PNG_BASE64 } from "@/lib/brand/logo-data";
import { APP_NAME } from "@/lib/constants";

/**
 * Sends email through any SMTP server. The simplest setup is your own Gmail account
 * with an App Password (see README > Email invites).
 */
export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

export function organizer() {
  return { name: process.env.EMAIL_FROM_NAME || APP_NAME, email: process.env.SMTP_USER ?? "" };
}

let transporter: Transporter | undefined;

function getTransporter(): Transporter {
  if (transporter) return transporter;
  const port = Number(process.env.SMTP_PORT || 465);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

export async function sendMail(opts: {
  to: string[];
  subject: string;
  html: string;
  text: string;
  ics?: { method: "REQUEST" | "CANCEL"; content: string };
  attachments?: { filename: string; content: Buffer; contentType: string }[];
}) {
  if (!isEmailConfigured()) throw new Error("EMAIL_NOT_CONFIGURED");
  const from = organizer();
  await getTransporter().sendMail({
    from: { name: from.name, address: from.email },
    replyTo: from.email,
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    html: opts.html,
    icalEvent: opts.ics
      ? { method: opts.ics.method, filename: opts.ics.method === "CANCEL" ? "cancel.ics" : "invite.ics", content: opts.ics.content }
      : undefined,
    attachments: [
      ...(opts.attachments ?? []),
      // Branded emails show the logo inline (see email/templates.ts).
      ...(opts.html.includes("cid:bm-logo")
        ? [{ filename: "logo.png", content: Buffer.from(LOGO_PNG_BASE64, "base64"), contentType: "image/png", cid: "bm-logo" }]
        : []),
    ],
  });
}
