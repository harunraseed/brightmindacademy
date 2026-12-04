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
  attendance?: Attendance | null;
  attendance_note?: string | null;
  attendance_marked_at?: string | null;
  /** For cancelled classes: "excluded" = not counted (teacher cancelled), "absent" = counted as absent. */
  cancellation?: Cancellation | null;
  cancel_reason?: string | null;
  /** Set on a compensation class: the cancelled class it makes up for. */
  compensates_session_id?: string | null;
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

// ---------------------------------------------------------------------
// Roles, portal and academics
// ---------------------------------------------------------------------
export type Role = "admin" | "teacher" | "student";
export type Attendance = "present" | "absent" | "late" | "excused";
export type Cancellation = "excluded" | "absent";
export type SubmissionStatus = "submitted" | "approved" | "needs_revision" | "rejected";
/** What a student sees for a homework: their submission status, or a state worked out from the due date. */
export type HomeworkState = SubmissionStatus | "pending" | "overdue";
export type PeriodType = "week" | "month";

export interface Profile {
  id: string;
  role: Role;
  full_name: string | null;
  email: string | null;
  student_id: string | null;
  is_active: boolean;
  must_change_password: boolean;
  password_changed_at: string | null;
  created_at: string;
}

/** Profile + data only the auth server knows (for the User Management page). */
export interface ManagedUser extends Profile {
  last_sign_in_at: string | null;
  banned: boolean;
  student: Pick<Student, "id" | "full_name" | "grade" | "board" | "status"> | null;
}

/** What a student may see about themselves (no fees, no private notes). */
export interface StudentSelf {
  id: string;
  full_name: string;
  grade: Grade;
  board: Board;
  subjects: string[];
  timezone: string;
  gmeet_link: string | null;
  status: StudentStatus;
  city_location: string | null;
  student_email: string | null;
}

export interface Homework {
  id: string;
  title: string;
  instructions: string | null;
  subject: string;
  grade: Grade;
  board: Board | null;
  student_ids: string[] | null;
  due_at: string;
  max_score: number | null;
  attachment_path: string | null;
  attachment_name: string | null;
  created_by: string | null;
  created_at: string;
}

export interface SubmissionHistoryEntry {
  attempt: number;
  submitted_at: string;
  status: SubmissionStatus;
  teacher_comment: string | null;
  score: number | null;
  reviewed_at: string | null;
}

export interface HomeworkSubmission {
  id: string;
  homework_id: string;
  student_id: string;
  file_paths: string[];
  note: string | null;
  status: SubmissionStatus;
  score: number | null;
  teacher_comment: string | null;
  attempt: number;
  history: SubmissionHistoryEntry[];
  submitted_at: string;
  reviewed_at: string | null;
}

export interface Worksheet {
  id: string;
  title: string;
  description: string | null;
  subject: string;
  grade: Grade;
  board: Board | null;
  file_path: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  /** Students in the grade + board who must NOT see this worksheet */
  excluded_student_ids?: string[];
  created_at: string;
}

export interface Test {
  id: string;
  title: string;
  subject: string;
  grade: Grade;
  board: Board | null;
  test_date: string;
  max_marks: number;
  description: string | null;
  /** null = everyone in the grade (+ board), for tests made before per-student tests */
  student_ids?: string[] | null;
  created_at: string;
}

export interface TestResult {
  id: string;
  test_id: string;
  student_id: string;
  marks: number | null;
  is_absent: boolean;
  remarks: string | null;
}

export interface ReportRemarks {
  summary: string | null;
  strengths: string | null;
  improvements: string | null;
}

export type SignedFile = { path: string; url: string | null; name: string };
