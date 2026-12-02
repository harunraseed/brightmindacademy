import { z } from "zod";

const phone = z
  .string()
  .trim()
  .max(20, "Too long")
  .regex(/^[+\d\s()-]*$/, "Only digits, spaces, + ( ) and - are allowed")
  .optional()
  .or(z.literal(""));

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email("Enter a valid email, e.g. name@gmail.com")
  .optional()
  .or(z.literal(""));

export const scheduleSlotSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  day_of_week: z.coerce.number().int().min(0).max(6),
  start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Pick a time"),
  duration_minutes: z.coerce.number().int().min(15, "Min 15 min").max(480, "Max 8 hours"),
  subject: z.string().trim().min(1, "Subject required").max(60),
});

export const studentFormSchema = z
  .object({
  id: z.string().uuid().optional().or(z.literal("")),
  full_name: z.string().trim().min(2, "Enter the student's full name").max(120),
  grade: z.enum(["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"]),
  board: z.enum(["CBSE", "ICSE", "State"]),
  subjects: z.array(z.string().trim().min(1)).min(1, "Add at least one subject"),
  city_location: z.string().trim().max(80).optional().or(z.literal("")),
  timezone: z.string().trim().min(1),
  student_phone: phone,
  parent_phone: phone,
  student_email: email,
  parent_email: email,
  invite_parent: z.boolean(),
  invite_student: z.boolean(),
  gmeet_link: z
    .string()
    .trim()
    .url("Paste the full link, e.g. https://meet.google.com/abc-defg-hij")
    .refine((v) => v.startsWith("https://"), "Link must start with https://")
    .optional()
    .or(z.literal("")),
  fee_type: z.enum(["monthly", "per_session"]),
  fee_amount: z.coerce.number().min(0, "Cannot be negative").max(1_000_000),
  status: z.enum(["active", "paused", "completed"]),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  schedules: z.array(scheduleSlotSchema).max(14),
})
  .superRefine((v, ctx) => {
    if (v.invite_parent && !v.parent_email) {
      ctx.addIssue({ code: "custom", path: ["parent_email"], message: "Add the parent's email to send the invite" });
    }
    if (v.invite_student && !v.student_email) {
      ctx.addIssue({ code: "custom", path: ["student_email"], message: "Add the student's email to send the invite" });
    }
  });

export type StudentFormValues = z.infer<typeof studentFormSchema>;
export type StudentFormInput = z.input<typeof studentFormSchema>;

export const extraClassSchema = z.object({
  student_id: z.string().uuid("Choose a student"),
  title: z.string().trim().max(120).optional().or(z.literal("")),
  subject: z.string().trim().min(1, "Subject required").max(60),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  start_time: z.string().regex(/^\d{2}:\d{2}$/, "Pick a time"),
  duration_minutes: z.coerce.number().int().min(15).max(480),
});

export type ExtraClassValues = z.infer<typeof extraClassSchema>;

export const paymentSchema = z.object({
  id: z.string().uuid(),
  amount_due: z.coerce.number().min(0).max(10_000_000),
  amount_paid: z.coerce.number().min(0).max(10_000_000),
  paid_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  payment_method: z.enum(["UPI", "Bank Transfer", "Cash"]),
  status: z.enum(["auto", "paid", "pending", "partial", "overdue"]),
});

export type PaymentValues = z.infer<typeof paymentSchema>;

export const meetLinkSchema = z
  .string()
  .trim()
  .url("Paste the full link, e.g. https://meet.google.com/abc-defg-hij")
  .refine((v) => v.startsWith("https://"), "Link must start with https://");

export const inviteRecipientsSchema = z.object({
  parent: z.boolean(),
  student: z.boolean(),
  others: z.array(z.string().trim().toLowerCase().email("One of the extra emails is not valid")).max(10),
});
export type InviteRecipients = z.infer<typeof inviteRecipientsSchema>;

export const createBillsSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}-01$/),
  mark_overdue: z.boolean(),
  items: z
    .array(z.object({ student_id: z.string().uuid(), amount_due: z.coerce.number().min(0).max(10_000_000) }))
    .min(1, "Pick at least one student")
    .max(500),
});
export type CreateBillsValues = z.infer<typeof createBillsSchema>;
