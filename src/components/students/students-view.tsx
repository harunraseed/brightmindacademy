"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  ChartLine as LineChart,
  Loader2,
  MapPin,
  MoreHorizontal,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FeeStatusBadge, GradeBadge, StudentStatusBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { StudentAvatar } from "@/components/shared/student-avatar";
import { deleteStudent } from "@/lib/actions/students";
import { GRADES, gradeStyle } from "@/lib/constants";
import { formatINR } from "@/lib/format";
import type { Grade, StudentStatus, StudentWithRelations } from "@/lib/types";
import { cn } from "@/lib/utils";
import { summarizeSchedules } from "./schedule-summary";
import { StudentFormDialog } from "./student-form-dialog";

type GradeFilter = "all" | Grade;
type StatusFilter = "all" | StudentStatus;

function feeRate(s: StudentWithRelations) {
  return `${formatINR(s.fee_amount)} / ${s.fee_type === "monthly" ? "month" : "class"}`;
}

export function StudentsView({
  students,
  emailEnabled,
  showFees = true,
}: {
  students: StudentWithRelations[];
  emailEnabled: boolean;
  showFees?: boolean;
}) {
  const [tab, setTab] = useState<GradeFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StudentWithRelations | null>(null);
  // A fresh form instance per open, so state from a previous save never leaks in.
  const [formKey, setFormKey] = useState(0);
  const [deleting, setDeleting] = useState<StudentWithRelations | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const counts = useMemo(() => {
    const c = new Map<string, number>();
    students.forEach((s) => c.set(s.grade, (c.get(s.grade) ?? 0) + 1));
    return c;
  }, [students]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      if (tab !== "all" && s.grade !== tab) return false;
      if (status !== "all" && s.status !== status) return false;
      if (!q) return true;
      return [s.full_name, s.city_location, s.board, ...(s.subjects ?? []), s.student_phone, s.parent_phone]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q));
    });
  }, [students, tab, status, query]);

  function openAdd() {
    setEditing(null);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }
  function openEdit(s: StudentWithRelations) {
    setEditing(s);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }
  function confirmDelete() {
    if (!deleting) return;
    const target = deleting;
    startDelete(async () => {
      const res = await deleteStudent(target.id);
      if (res.ok) toast.success(`${target.full_name} deleted`);
      else toast.error(res.error);
      setDeleting(null);
    });
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Select value={tab} onValueChange={(v) => setTab(v as GradeFilter)}>
          <SelectTrigger className="w-full sm:w-56" aria-label="Filter by grade">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All grades ({students.length})</SelectItem>
            {GRADES.map((g) => (
              <SelectItem key={g} value={g}>
                <span className="inline-flex items-center gap-2">
                  <span className={cn("size-2 rounded-full", gradeStyle(g).dot)} />
                  {gradeStyle(g).label} ({counts.get(g) ?? 0})
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <div className="relative flex-1 lg:w-72 lg:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, city, subject…"
              className="pl-9"
              aria-label="Search students"
            />
          </div>
          <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
            <SelectTrigger className="w-32" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="paused">Paused</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={openAdd} className="hidden sm:inline-flex" variant="brand">
            <UserPlus />
            Add Student
          </Button>
        </div>
      </div>

      {students.length === 0 ? (
        <Card>
          <EmptyState
            illustration="students"
            title="No students yet"
            description="Add your first student with their Meet link, fees and weekly class times."
            action={
              <Button onClick={openAdd} variant="brand">
                <UserPlus /> Add your first student
              </Button>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState illustration="search" title="No matching students" description="Try a different search or filter." />
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <Card className="hidden overflow-hidden xl:block">
            <table className="w-full text-sm">
              <thead className="border-b bg-slate-50/80 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-3 py-3">Location</th>
                  <th className="px-3 py-3">Subjects</th>
                  <th className="px-3 py-3">Weekly schedule</th>
                  {showFees && <th className="px-3 py-3">Fee</th>}
                  <th className="px-3 py-3" title="Conducted / planned classes this month">Classes</th>
                  {showFees && <th className="px-3 py-3">This month</th>}
                  <th className="px-5 py-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((s) => (
                  <tr key={s.id} className={cn("align-top transition hover:bg-slate-50/60", s.status !== "active" && "opacity-70")}>
                    <td className="px-5 py-3.5">
                      <Link href={`/students/${s.id}`} className="flex items-center gap-3 text-left">
                        <StudentAvatar name={s.full_name} grade={s.grade} />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 hover:text-blue-700">{s.full_name}</p>
                          <div className="mt-1 flex items-center gap-1.5">
                            <GradeBadge grade={s.grade} />
                            <span className="text-xs text-slate-500">{s.board}</span>
                            {s.status !== "active" && <StudentStatusBadge status={s.status} />}
                          </div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-slate-600">{s.city_location || "—"}</td>
                    <td className="max-w-48 px-3 py-3.5 text-slate-600">{s.subjects.join(", ") || "—"}</td>
                    <td className="px-3 py-3.5 text-slate-600">
                      <ScheduleLines student={s} />
                    </td>
                    {showFees && <td className="px-3 py-3.5 whitespace-nowrap text-slate-700 tabular-nums">{feeRate(s)}</td>}
                    <td className="px-3 py-3.5">
                      <ClassCount student={s} />
                    </td>
                    {showFees && (
                      <td className="px-3 py-3.5">
                        <FeeStatusBadge status={s.current_fee?.status ?? null} />
                      </td>
                    )}
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end">
                        <RowActions student={s} onEdit={openEdit} onDelete={setDeleting} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Phone + tablet cards */}
          <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
            {filtered.map((s) => (
              <li key={s.id}>
                <Card className={cn("flex h-full flex-col gap-3 p-4", s.status !== "active" && "opacity-75")}>
                  <div className="flex items-start gap-3">
                    <StudentAvatar name={s.full_name} grade={s.grade} className="size-10" />
                    <Link href={`/students/${s.id}`} className="min-w-0 flex-1 text-left">
                      <p className="truncate font-medium text-slate-900">{s.full_name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <GradeBadge grade={s.grade} />
                        <span className="text-xs text-slate-500">{s.board}</span>
                        {s.status !== "active" && <StudentStatusBadge status={s.status} />}
                      </div>
                    </Link>
                    <RowActions student={s} onEdit={openEdit} onDelete={setDeleting} />
                  </div>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                    <div className="col-span-2 flex items-center gap-1.5 text-slate-600">
                      <MapPin className="size-3.5 text-slate-400" />
                      {s.city_location || "No location"} · {s.subjects.join(", ") || "No subjects"}
                    </div>
                    <div className="col-span-2">
                      <dt className="sr-only">Weekly schedule</dt>
                      <dd className="text-slate-600">
                        <ScheduleLines student={s} />
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
                    <span className="text-sm font-medium text-slate-800 tabular-nums">{showFees ? feeRate(s) : s.board}</span>
                    <div className="flex items-center gap-2">
                      <ClassCount student={s} />
                      {showFees && <FeeStatusBadge status={s.current_fee?.status ?? null} />}
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Floating add button on phones */}
      <Button
        onClick={openAdd}
        variant="brand"
        size="lg"
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 rounded-full shadow-lg sm:hidden"
      >
        <UserPlus />
        Add Student
      </Button>

      <StudentFormDialog key={formKey} open={formOpen} onOpenChange={setFormOpen} student={editing} emailEnabled={emailEnabled} />

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && !isDeleting && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.full_name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the student, their weekly schedule, all their classes and fee records. This
              cannot be undone. To stop classes but keep history, edit the student and set status to Paused or
              Completed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
            >
              {isDeleting && <Loader2 className="animate-spin" />}
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ScheduleLines({ student }: { student: StudentWithRelations }) {
  const { ours, theirs, ourLabel, theirLabel } = summarizeSchedules(student.schedules, student.timezone);
  if (!ours.length) return <span className="text-slate-400">No weekly classes</span>;
  return (
    <div className="space-y-0.5">
      {ours.map((l) => (
        <p key={l} className="whitespace-nowrap">
          {l} <span className="text-[11px] text-slate-400">{ourLabel}</span>
        </p>
      ))}
      {theirs.map((l) => (
        <p key={`t-${l}`} className="whitespace-nowrap text-xs text-indigo-700">
          {l} <span className="text-[11px] text-indigo-400">{theirLabel}</span>
        </p>
      ))}
    </div>
  );
}

/** "3 / 8" = conducted / planned classes this month. */
function ClassCount({ student }: { student: StudentWithRelations }) {
  const { planned, conducted, cancelled } = student.month_stats;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-slate-700 tabular-nums"
      title={`This month: ${conducted} conducted of ${planned} planned${cancelled ? `, ${cancelled} cancelled` : ""}`}
    >
      {conducted}/{planned}
      <span className="font-normal text-slate-500">classes</span>
    </span>
  );
}

function RowActions({
  student,
  onEdit,
  onDelete,
}: {
  student: StudentWithRelations;
  onEdit: (s: StudentWithRelations) => void;
  onDelete: (s: StudentWithRelations) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${student.full_name}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/students/${student.id}`}>
            <LineChart /> Progress and reports
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onEdit(student)}>
          <Pencil /> Edit student
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!student.gmeet_link}
          onSelect={() => student.gmeet_link && window.open(student.gmeet_link, "_blank", "noopener,noreferrer")}
        >
          <Video /> Open Meet link
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(student)}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
