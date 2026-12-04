import {
  BookOpenCheck,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardCheck,
  FileText,
  FolderOpen,
  House,
  LayoutDashboard,
  ShieldCheck,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; primary?: boolean };
export type NavVariant = "admin" | "teacher" | "student";

const STAFF: (NavItem & { adminOnly?: boolean })[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, primary: true },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, primary: true },
  { href: "/students", label: "Students", icon: Users, primary: true },
  { href: "/attendance", label: "Attendance", icon: ClipboardCheck },
  { href: "/homework", label: "Homework", icon: BookOpenCheck, primary: true },
  { href: "/worksheets", label: "Worksheets", icon: FolderOpen },
  { href: "/tests", label: "Tests", icon: ChartNoAxesCombined },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/fees", label: "Fees", icon: Wallet, adminOnly: true },
  { href: "/users", label: "Users", icon: ShieldCheck, adminOnly: true },
  { href: "/account", label: "My account", icon: UserRound },
];

const STUDENT: NavItem[] = [
  { href: "/student", label: "Home", icon: House, primary: true },
  { href: "/student/homework", label: "Homework", icon: BookOpenCheck, primary: true },
  { href: "/student/worksheets", label: "Worksheets", icon: FolderOpen, primary: true },
  { href: "/student/attendance", label: "Attendance", icon: ClipboardCheck },
  { href: "/student/results", label: "Results", icon: ChartNoAxesCombined, primary: true },
  { href: "/student/reports", label: "Reports", icon: FileText },
  { href: "/student/account", label: "My account", icon: UserRound },
];

export function navFor(variant: NavVariant): NavItem[] {
  if (variant === "student") return STUDENT;
  return STAFF.filter((i) => variant === "admin" || !i.adminOnly);
}
