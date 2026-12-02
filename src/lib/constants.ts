import type { Board, FeeStatus, Grade, PaymentMethod, SessionStatus, StudentStatus } from "./types";

export const APP_NAME = "BrightMind Academy";
export const APP_TIMEZONE = process.env.NEXT_PUBLIC_APP_TIMEZONE || "Asia/Kolkata";
export const SESSION_GENERATION_DAYS = 28;

export const GRADES: Grade[] = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"];
export const DEFAULT_GRADE: Grade = "10th";
export const BOARDS: Board[] = ["CBSE", "ICSE", "State"];
export const PAYMENT_METHODS: PaymentMethod[] = ["UPI", "Bank Transfer", "Cash"];
export const STUDENT_STATUSES: StudentStatus[] = ["active", "paused", "completed"];
export const SESSION_STATUSES: SessionStatus[] = ["scheduled", "completed", "cancelled", "rescheduled"];
export const FEE_STATUSES: FeeStatus[] = ["pending", "partial", "paid", "overdue"];

export const SUBJECT_SUGGESTIONS = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Science",
  "English",
  "Computer Science",
  "Accountancy",
  "Economics",
  "Business Studies",
];

export const DAYS = [
  { value: 0, short: "Sun", long: "Sunday" },
  { value: 1, short: "Mon", long: "Monday" },
  { value: 2, short: "Tue", long: "Tuesday" },
  { value: 3, short: "Wed", long: "Wednesday" },
  { value: 4, short: "Thu", long: "Thursday" },
  { value: 5, short: "Fri", long: "Friday" },
  { value: 6, short: "Sat", long: "Saturday" },
] as const;

export const TIMEZONE_OPTIONS = [
  { value: "Asia/Kolkata", label: "India (IST)" },
  { value: "Asia/Dubai", label: "UAE (GST)" },
  { value: "Asia/Riyadh", label: "Saudi Arabia" },
  { value: "Asia/Qatar", label: "Qatar" },
  { value: "Asia/Kuwait", label: "Kuwait" },
  { value: "Asia/Muscat", label: "Oman" },
  { value: "Asia/Singapore", label: "Singapore" },
  { value: "Asia/Kathmandu", label: "Nepal" },
  { value: "Europe/London", label: "United Kingdom" },
  { value: "America/New_York", label: "US Eastern" },
  { value: "America/Chicago", label: "US Central" },
  { value: "America/Los_Angeles", label: "US Pacific" },
  { value: "America/Toronto", label: "Canada (Toronto)" },
  { value: "Australia/Sydney", label: "Australia (Sydney)" },
];

type GradeStyle = { badge: string; dot: string; bar: string; avatar: string; label: string };

/**
 * Tailwind classes for each grade (written out in full so Tailwind keeps them).
 * 10th = Blue, 11th = Emerald, 12th = Purple. Calendar colours live in globals.css (.bm-grade-N).
 */
export const GRADE_STYLES: Record<Grade, GradeStyle> = {
  "1st": { badge: "bg-slate-100 text-slate-700 ring-slate-500/20", dot: "bg-slate-500", bar: "border-l-slate-500", avatar: "bg-slate-200 text-slate-700", label: "1st Grade" },
  "2nd": { badge: "bg-indigo-50 text-indigo-700 ring-indigo-600/20", dot: "bg-indigo-500", bar: "border-l-indigo-500", avatar: "bg-indigo-100 text-indigo-700", label: "2nd Grade" },
  "3rd": { badge: "bg-teal-50 text-teal-700 ring-teal-600/20", dot: "bg-teal-500", bar: "border-l-teal-500", avatar: "bg-teal-100 text-teal-700", label: "3rd Grade" },
  "4th": { badge: "bg-pink-50 text-pink-700 ring-pink-600/20", dot: "bg-pink-500", bar: "border-l-pink-500", avatar: "bg-pink-100 text-pink-700", label: "4th Grade" },
  "5th": { badge: "bg-lime-50 text-lime-800 ring-lime-600/20", dot: "bg-lime-500", bar: "border-l-lime-500", avatar: "bg-lime-100 text-lime-800", label: "5th Grade" },
  "6th": { badge: "bg-orange-50 text-orange-700 ring-orange-600/20", dot: "bg-orange-500", bar: "border-l-orange-500", avatar: "bg-orange-100 text-orange-700", label: "6th Grade" },
  "7th": { badge: "bg-cyan-50 text-cyan-700 ring-cyan-600/20", dot: "bg-cyan-500", bar: "border-l-cyan-500", avatar: "bg-cyan-100 text-cyan-700", label: "7th Grade" },
  "8th": { badge: "bg-rose-50 text-rose-700 ring-rose-600/20", dot: "bg-rose-500", bar: "border-l-rose-500", avatar: "bg-rose-100 text-rose-700", label: "8th Grade" },
  "9th": { badge: "bg-amber-50 text-amber-800 ring-amber-600/20", dot: "bg-amber-500", bar: "border-l-amber-500", avatar: "bg-amber-100 text-amber-800", label: "9th Grade" },
  "10th": { badge: "bg-blue-50 text-blue-700 ring-blue-600/20", dot: "bg-blue-500", bar: "border-l-blue-500", avatar: "bg-blue-100 text-blue-700", label: "10th Grade" },
  "11th": { badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", dot: "bg-emerald-500", bar: "border-l-emerald-500", avatar: "bg-emerald-100 text-emerald-700", label: "11th Grade" },
  "12th": { badge: "bg-violet-50 text-violet-700 ring-violet-600/20", dot: "bg-violet-500", bar: "border-l-violet-500", avatar: "bg-violet-100 text-violet-700", label: "12th Grade" },
};

/** Safe lookup: unknown grades (old data) fall back to the 10th style. */
export function gradeStyle(grade: string | null | undefined): GradeStyle {
  return GRADE_STYLES[(grade ?? "") as Grade] ?? GRADE_STYLES["10th"];
}

/** Short label for a timezone, e.g. "IST" or "Dubai". */
export function tzShortLabel(tz: string): string {
  if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta") return "IST";
  return (tz.split("/").pop() ?? tz).replace(/_/g, " ");
}

export const SESSION_STATUS_STYLES: Record<SessionStatus, { label: string; badge: string }> = {
  scheduled: { label: "Scheduled", badge: "bg-slate-100 text-slate-700 ring-slate-500/20" },
  completed: { label: "Completed", badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  cancelled: { label: "Cancelled", badge: "bg-rose-50 text-rose-700 ring-rose-600/20" },
  rescheduled: { label: "Rescheduled", badge: "bg-amber-50 text-amber-800 ring-amber-600/20" },
};

export const FEE_STATUS_STYLES: Record<FeeStatus, { label: string; badge: string }> = {
  paid: { label: "Paid", badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  pending: { label: "Pending", badge: "bg-amber-50 text-amber-800 ring-amber-600/20" },
  partial: { label: "Partial", badge: "bg-sky-50 text-sky-700 ring-sky-600/20" },
  overdue: { label: "Overdue", badge: "bg-rose-50 text-rose-700 ring-rose-600/20" },
};

export const STUDENT_STATUS_STYLES: Record<StudentStatus, { label: string; badge: string }> = {
  active: { label: "Active", badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  paused: { label: "Paused", badge: "bg-amber-50 text-amber-800 ring-amber-600/20" },
  completed: { label: "Completed", badge: "bg-slate-100 text-slate-600 ring-slate-500/20" },
};
