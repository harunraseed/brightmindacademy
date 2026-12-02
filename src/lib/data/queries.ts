import "server-only";
import { APP_TIMEZONE } from "@/lib/constants";
import { currentMonthStart, monthRangeISO, todayRange } from "@/lib/dates";

/** How many times each weekday (0 = Sun) occurs in a month given as "yyyy-MM-01". */
function weekdayCounts(month: string): number[] {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (let d = 1; d <= days; d++) counts[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]!++;
  return counts;
}
import { friendlyError } from "@/lib/actions/errors";
import { requireUser } from "@/lib/supabase/server";
import type {
  BillableStudent,
  FeeRecord,
  MonthClassStats,
  FeeWithStudent,
  Schedule,
  SessionWithStudent,
  Student,
  StudentLite,
  StudentWithRelations,
} from "@/lib/types";

const STUDENT_LITE =
  "id, full_name, grade, board, subjects, city_location, timezone, student_phone, parent_phone, student_email, parent_email, invite_parent, invite_student, gmeet_link";

function fail(error: Parameters<typeof friendlyError>[0], what: string): never {
  throw new Error(friendlyError(error, `Could not load ${what}.`));
}

const num = (v: unknown) => Number(v ?? 0);

function normalizeFee<T extends FeeRecord>(f: T): T {
  return { ...f, amount_due: num(f.amount_due), amount_paid: num(f.amount_paid) };
}

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

/** Planned (not cancelled) and conducted (completed) classes per student for one month. */
async function getMonthClassStats(supabase: Supabase, month: string): Promise<Map<string, MonthClassStats>> {
  const { start, end } = monthRangeISO(month, APP_TIMEZONE);
  const { data, error } = await supabase
    .from("class_sessions")
    .select("student_id, status")
    .gte("start_datetime", start)
    .lt("start_datetime", end);
  if (error) fail(error, "class counts");
  const stats = new Map<string, MonthClassStats>();
  for (const row of (data ?? []) as { student_id: string; status: string }[]) {
    const s = stats.get(row.student_id) ?? { planned: 0, conducted: 0, cancelled: 0 };
    if (row.status === "cancelled") s.cancelled++;
    else s.planned++;
    if (row.status === "completed") s.conducted++;
    stats.set(row.student_id, s);
  }
  return stats;
}

const EMPTY_STATS: MonthClassStats = { planned: 0, conducted: 0, cancelled: 0 };

export async function getDashboardData() {
  const { supabase } = await requireUser();
  const { start, end } = todayRange(APP_TIMEZONE);
  const month = currentMonthStart(APP_TIMEZONE);

  const [activeRes, todayRes, monthFeesRes, outstandingRes] = await Promise.all([
    supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase
      .from("class_sessions")
      .select(`*, student:students(${STUDENT_LITE})`)
      .gte("start_datetime", start.toISOString())
      .lt("start_datetime", end.toISOString())
      .order("start_datetime", { ascending: true }),
    supabase
      .from("fee_records")
      .select("*, student:students(id, full_name, grade, parent_phone, fee_type, fee_amount)")
      .eq("billing_month", month),
    supabase.from("fee_records").select("amount_due, amount_paid").neq("status", "paid"),
  ]);

  if (activeRes.error) fail(activeRes.error, "students");
  if (todayRes.error) fail(todayRes.error, "today's classes");
  if (monthFeesRes.error) fail(monthFeesRes.error, "fees");
  if (outstandingRes.error) fail(outstandingRes.error, "fees");

  const todaySessions = (todayRes.data ?? []) as SessionWithStudent[];
  const monthFees = ((monthFeesRes.data ?? []) as FeeWithStudent[]).map(normalizeFee);

  const collectedThisMonth = monthFees.reduce((sum, f) => sum + f.amount_paid, 0);
  const pendingTotal = (outstandingRes.data ?? []).reduce(
    (sum, f) => sum + Math.max(0, num(f.amount_due) - num(f.amount_paid)),
    0,
  );
  const pendingThisMonth = monthFees
    .filter((f) => f.status !== "paid")
    .sort((a, b) => (a.student?.full_name ?? "").localeCompare(b.student?.full_name ?? ""));

  return {
    month,
    activeStudents: activeRes.count ?? 0,
    todaySessions,
    todayClassCount: todaySessions.filter((s) => s.status !== "cancelled").length,
    collectedThisMonth,
    pendingTotal,
    pendingThisMonth,
    monthFeesGenerated: monthFees.length > 0,
  };
}

export async function getStudentsPageData(): Promise<StudentWithRelations[]> {
  const { supabase } = await requireUser();
  const month = currentMonthStart(APP_TIMEZONE);

  const [studentsRes, feesRes, stats] = await Promise.all([
    supabase
      .from("students")
      .select("*, schedules(*)")
      .order("full_name", { ascending: true }),
    supabase.from("fee_records").select("*").eq("billing_month", month),
    getMonthClassStats(supabase, month),
  ]);
  if (studentsRes.error) fail(studentsRes.error, "students");
  if (feesRes.error) fail(feesRes.error, "fees");

  const feeByStudent = new Map<string, FeeRecord>();
  for (const f of (feesRes.data ?? []) as FeeRecord[]) feeByStudent.set(f.student_id, normalizeFee(f));

  return ((studentsRes.data ?? []) as (Student & { schedules: Schedule[] })[]).map((s) => ({
    ...s,
    fee_amount: num(s.fee_amount),
    schedules: [...(s.schedules ?? [])].sort(
      (a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time),
    ),
    current_fee: feeByStudent.get(s.id) ?? null,
    month_stats: stats.get(s.id) ?? EMPTY_STATS,
  }));
}

export async function getFeesPageData(month: string) {
  const { supabase } = await requireUser();
  const [feesRes, activeRes, statsMap] = await Promise.all([
    supabase
      .from("fee_records")
      .select("*, student:students(id, full_name, grade, parent_phone, fee_type, fee_amount)")
      .eq("billing_month", month),
    supabase
      .from("students")
      .select("id, full_name, grade, fee_type, fee_amount, schedules(day_of_week, is_active)")
      .eq("status", "active")
      .order("full_name"),
    getMonthClassStats(supabase, month),
  ]);
  if (feesRes.error) fail(feesRes.error, "fees");
  if (activeRes.error) fail(activeRes.error, "students");

  const fees = ((feesRes.data ?? []) as FeeWithStudent[])
    .map(normalizeFee)
    .sort((a, b) => (a.student?.full_name ?? "").localeCompare(b.student?.full_name ?? ""));
  type Row = BillableStudent & { schedules: { day_of_week: number; is_active: boolean }[] | null };
  const rows = (activeRes.data ?? []) as Row[];
  const activeStudents: BillableStudent[] = rows.map((s) => ({
    id: s.id,
    full_name: s.full_name,
    grade: s.grade,
    fee_type: s.fee_type,
    fee_amount: num(s.fee_amount),
  }));

  // Future months are not on the calendar yet: estimate planned classes from the weekly timetable.
  if (month > currentMonthStart(APP_TIMEZONE)) {
    const perDay = weekdayCounts(month);
    for (const r of rows) {
      const expected = (r.schedules ?? []).filter((x) => x.is_active).reduce((sum, x) => sum + (perDay[x.day_of_week] ?? 0), 0);
      const current = statsMap.get(r.id) ?? { ...EMPTY_STATS };
      if (expected > current.planned) statsMap.set(r.id, { ...current, planned: expected, estimated: true });
    }
  }

  return { fees, activeStudents, stats: Object.fromEntries(statsMap) as Record<string, MonthClassStats> };
}

export async function getActiveStudentsLite(): Promise<StudentLite[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("students")
    .select(STUDENT_LITE)
    .eq("status", "active")
    .order("full_name");
  if (error) fail(error, "students");
  return (data ?? []) as StudentLite[];
}
