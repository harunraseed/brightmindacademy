export type Grade =
  | "1st"
  | "2nd"
  | "3rd"
  | "4th"
  | "5th"
  | "6th"
  | "7th"
  | "8th"
  | "9th"
  | "10th"
  | "11th"
  | "12th";
export type Board = "CBSE" | "ICSE" | "State";
export type FeeType = "monthly" | "per_session";
export type StudentStatus = "active" | "paused" | "completed";
export type SessionStatus = "scheduled" | "completed" | "cancelled" | "rescheduled";
export type FeeStatus = "paid" | "pending" | "partial" | "overdue";
export type PaymentMethod = "UPI" | "Bank Transfer" | "Cash";

export interface Student {
  id: string;
  full_name: string;
  grade: Grade;
  board: Board;
  subjects: string[];
  city_location: string | null;
  timezone: string;
  student_phone: string | null;
  parent_phone: string | null;
  student_email: string | null;
  parent_email: string | null;
  invite_parent: boolean;
  invite_student: boolean;
  gmeet_link: string | null;
  fee_type: FeeType;
  fee_amount: number;
  status: StudentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Schedule {
  id: string;
  student_id: string;
  day_of_week: number;
  start_time: string; // "HH:MM:SS"
  duration_minutes: number;
  subject: string;
  is_active: boolean;
}

export interface ClassSession {
  id: string;
  student_id: string;
  schedule_id: string | null;
  occurrence_date: string | null;
  title: string;
  subject: string | null;
  start_datetime: string;
  end_datetime: string;
  gmeet_link: string | null;
  status: SessionStatus;
  topic_covered: string | null;
  is_extra: boolean;
}

export interface FeeRecord {
  id: string;
  student_id: string;
  billing_month: string; // "YYYY-MM-01"
  amount_due: number;
  amount_paid: number;
  status: FeeStatus;
  paid_date: string | null;
  payment_method: PaymentMethod | null;
}

export type StudentLite = Pick<
  Student,
  | "id"
  | "full_name"
  | "grade"
  | "board"
  | "subjects"
  | "city_location"
  | "timezone"
  | "student_phone"
  | "parent_phone"
  | "student_email"
  | "parent_email"
  | "invite_parent"
  | "invite_student"
  | "gmeet_link"
>;

export type SessionWithStudent = ClassSession & { student: StudentLite | null };
export type FeeWithStudent = FeeRecord & {
  student: Pick<Student, "id" | "full_name" | "grade" | "parent_phone" | "fee_type" | "fee_amount"> | null;
};
/** Classes in one month: planned = not cancelled, conducted = completed. */
export interface MonthClassStats {
  planned: number;
  conducted: number;
  cancelled: number;
  /** true when "planned" was worked out from the weekly timetable (month not on the calendar yet) */
  estimated?: boolean;
}

export type StudentWithRelations = Student & {
  schedules: Schedule[];
  current_fee: FeeRecord | null;
  month_stats: MonthClassStats;
};

export type BillableStudent = Pick<Student, "id" | "full_name" | "grade" | "fee_type" | "fee_amount">;

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string; warning?: string }
  | { ok: false; error: string };
