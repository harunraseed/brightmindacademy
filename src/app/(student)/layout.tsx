import { AppSidebar } from "@/components/layout/app-sidebar";
import { MobileBottomNav, MobileTopBar } from "@/components/layout/mobile-nav";
import { requireStudent } from "@/lib/auth";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await requireStudent();
  const name = profile.full_name || user.email || "Student";
  return (
    <div className="flex min-h-dvh">
      <AppSidebar variant="student" name={name} email={user.email ?? ""} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar variant="student" />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 sm:px-6 md:pb-10 lg:px-8 lg:pt-8">{children}</main>
      </div>
      <MobileBottomNav variant="student" name={name} />
    </div>
  );
}
