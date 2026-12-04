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
  kind: z.enum(["extra", "compensation"]).default("extra"),
  compensates_session_id: z.string().uuid().optional().or(z.literal("")),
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

// ---------------------------------------------------------------------
// Accounts + passwords
// ---------------------------------------------------------------------
export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use at most 72 characters")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

export const newPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

export const changePasswordSchema = z
  .object({ current: z.string().min(1, "Enter your current password"), password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" })
  .refine((v) => v.password !== v.current, { path: ["password"], message: "Pick a password different from the current one" });

const loginEmail = z.string().trim().toLowerCase().max(254).email("Enter a valid email, e.g. name@gmail.com");

export const createStaffSchema = z.object({
  full_name: z.string().trim().min(2, "Enter the full name").max(120),
  email: loginEmail,
  role: z.enum(["admin", "teacher"]),
  password: passwordSchema,
  send_email: z.boolean(),
});
export type CreateStaffValues = z.infer<typeof createStaffSchema>;

export const createStudentLoginSchema = z.object({
  student_id: z.string().uuid("Choose a student"),
  email: loginEmail,
  password: passwordSchema,
  send_email: z.boolean(),
});
export type CreateStudentLoginValues = z.infer<typeof createStudentLoginSchema>;

// ---------------------------------------------------------------------
// Academics
// ---------------------------------------------------------------------
const grade = z.enum(["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"]);
const boardOrAll = z.enum(["CBSE", "ICSE", "State", "all"]);
const storagePath = z
  .string()
  .min(3)
  .max(400)
  .regex(/^[A-Za-z0-9/_.-]+$/, "Invalid file")
  .refine((v) => !v.includes(".."), "Invalid file");

export const attendanceSchema = z.object({
  session_id: z.string().uuid(),
  attendance: z.enum(["present", "absent", "late", "excused"]).nullable(),
  note: z.string().trim().max(500).optional().or(z.literal("")),
});

export const homeworkSchema = z
  .object({
    id: z.string().uuid().optional().or(z.literal("")),
    title: z.string().trim().min(2, "Give the homework a title").max(160),
    subject: z.string().trim().min(1, "Subject required").max(60),
    grade,
    board: boardOrAll,
    assign_to: z.enum(["class", "students"]).default("students"),
    student_ids: z.array(z.string().uuid()).max(200),
    due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a due date"),
    due_time: z.string().regex(/^\d{2}:\d{2}$/, "Pick a time"),
    instructions: z.string().trim().max(5000).optional().or(z.literal("")),
    max_score: z.coerce.number().min(0).max(1000).optional().or(z.literal("")),
    attachment_path: storagePath.optional().or(z.literal("")),
    attachment_name: z.string().trim().max(200).optional().or(z.literal("")),
    remove_attachment: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.assign_to === "students" && v.student_ids.length === 0) {
      ctx.addIssue({ code: "custom", path: ["student_ids"], message: "Pick at least one student" });
    }
  });
export type HomeworkValues = z.infer<typeof homeworkSchema>;
export type HomeworkInput = z.input<typeof homeworkSchema>;

export const reviewSchema = z.object({
  submission_id: z.string().uuid(),
  status: z.enum(["approved", "needs_revision", "rejected"]),
  comment: z.string().trim().max(2000).optional().or(z.literal("")),
  score: z.coerce.number().min(0).max(1000).optional().or(z.literal("")),
});
export type ReviewValues = z.infer<typeof reviewSchema>;

export const submitHomeworkSchema = z.object({
  homework_id: z.string().uuid(),
  files: z.array(storagePath).min(1, "Add at least one photo").max(10, "Up to 10 photos"),
  note: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const worksheetSchema = z.object({
  title: z.string().trim().min(2, "Give the worksheet a title").max(160),
  subject: z.string().trim().min(1, "Subject required").max(60),
  grade,
  board: boardOrAll,
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  file_path: storagePath,
  file_name: z.string().trim().min(1).max(200),
  mime_type: z.string().max(120).optional().or(z.literal("")),
  size_bytes: z.coerce.number().int().min(0).max(30 * 1024 * 1024),
  excluded_student_ids: z.array(z.string().uuid()).max(500).default([]),
});
export type WorksheetValues = z.input<typeof worksheetSchema>;

export const testSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  title: z.string().trim().min(2, "Give the test a name").max(160),
  subject: z.string().trim().min(1, "Subject required").max(60),
  grade,
  board: boardOrAll,
  test_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  max_marks: z.coerce.number().positive("Must be more than 0").max(1000),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  student_ids: z.array(z.string().uuid()).min(1, "Pick at least one student").max(500),
});
export type TestValues = z.infer<typeof testSchema>;
export type TestInput = z.input<typeof testSchema>;

export const marksSchema = z.object({
  test_id: z.string().uuid(),
  rows: z
    .array(
      z.object({
        student_id: z.string().uuid(),
        marks: z.union([z.coerce.number().min(0).max(1000), z.literal(""), z.null()]),
        is_absent: z.boolean(),
        remarks: z.string().trim().max(500).optional().or(z.literal("")),
      }),
    )
    .max(500),
});
export type MarksValues = z.infer<typeof marksSchema>;

export const periodSchema = z.object({
  type: z.enum(["week", "month"]),
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const remarksSchema = z.object({
  student_id: z.string().uuid(),
  period_type: z.enum(["week", "month"]),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  summary: z.string().trim().max(2000).optional().or(z.literal("")),
  strengths: z.string().trim().max(1000).optional().or(z.literal("")),
  improvements: z.string().trim().max(1000).optional().or(z.literal("")),
});
export type RemarksValues = z.infer<typeof remarksSchema>;

export const cancelClassSchema = z.object({
  session_id: z.string().uuid(),
  cancellation: z.enum(["excluded", "absent"]),
  reason: z.string().trim().max(500, "Keep the reason under 500 characters").optional().or(z.literal("")),
});
export type CancelClassValues = z.infer<typeof cancelClassSchema>;
