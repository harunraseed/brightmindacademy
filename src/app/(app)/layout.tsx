import { AppSidebar } from "@/components/layout/app-sidebar";
import { MobileBottomNav, MobileTopBar } from "@/components/layout/mobile-nav";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();

  return (
    <div className="flex min-h-dvh">
      <AppSidebar email={user.email ?? ""} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-28 sm:px-6 md:pb-10 lg:px-8 lg:pt-8">
          {children}
        </main>
      </div>
      <MobileBottomNav />
    </div>
  );
}
