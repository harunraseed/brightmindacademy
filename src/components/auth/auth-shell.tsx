import { BookOpenCheck, CalendarCheck2, ChartNoAxesCombined, FileText } from "lucide-react";
import { Logo, LogoMark } from "@/components/shared/logo";

const FEATURES = [
  { icon: CalendarCheck2, text: "Classes, attendance and Google Meet in one place" },
  { icon: BookOpenCheck, text: "Homework: upload a photo, get feedback from your teacher" },
  { icon: FileText, text: "Worksheets for your class and board" },
  { icon: ChartNoAxesCombined, text: "Test results and weekly progress reports" },
];

/** Two-panel layout used by sign-in, forgot password and set-password pages. */
export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="bm-brand-surface relative hidden overflow-hidden p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="relative flex items-center gap-3">
          <LogoMark className="size-14 ring-4 ring-white/15" priority />
          <div>
            <p className="text-lg font-semibold">BrightMind Academy</p>
            <p className="text-sm text-blue-200">Learning portal for students and teachers</p>
          </div>
        </div>
        <div className="relative max-w-md space-y-6">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">
            Learn, practise and grow, <span className="text-brand">every week.</span>
          </h2>
          <ul className="space-y-3 text-blue-100">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10">
                  <Icon className="size-4 text-brand" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-blue-200/80">© {new Date().getFullYear()} BrightMind Academy</p>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 lg:hidden" />
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {description && <p className="mt-1 mb-8 text-sm text-muted-foreground">{description}</p>}
          {children}
          {footer && <div className="mt-8 text-center text-xs text-muted-foreground">{footer}</div>}
        </div>
      </section>
    </main>
  );
}
