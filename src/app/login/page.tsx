import type { Metadata } from "next";
import { CalendarDays, Video, Wallet } from "lucide-react";
import { Logo, LogoMark } from "@/components/shared/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel (tablet landscape + desktop) */}
      <section className="relative hidden overflow-hidden bg-primary p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -top-24 -right-24 size-96 rounded-full bg-brand/20 blur-3xl" />
        <div className="absolute bottom-0 -left-24 size-80 rounded-full bg-indigo-500/30 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <LogoMark className="size-11" />
          <div>
            <p className="text-lg font-semibold">BrightMind Academy</p>
            <p className="text-sm text-indigo-200">Online tuition for Grades 10, 11 &amp; 12</p>
          </div>
        </div>
        <div className="relative max-w-md space-y-6">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">
            Every class, student and fee, <span className="text-brand">in one place.</span>
          </h2>
          <ul className="space-y-3 text-indigo-100">
            {[
              { icon: CalendarDays, text: "Your weekly timetable, colour-coded by grade" },
              { icon: Video, text: "One tap to join each student's Google Meet" },
              { icon: Wallet, text: "Track fees and send WhatsApp reminders" },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-lg bg-white/10">
                  <Icon className="size-4 text-brand" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-indigo-300">© {new Date().getFullYear()} BrightMind Academy</p>
      </section>

      {/* Form */}
      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 lg:hidden" />
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Welcome back</h1>
          <p className="mt-1 mb-8 text-sm text-muted-foreground">Sign in to manage your classes and students.</p>
          <LoginForm next={next} />
          <p className="mt-8 text-center text-xs text-muted-foreground">
            Private workspace. Accounts are created by the administrator only.
          </p>
        </div>
      </section>
    </main>
  );
}
