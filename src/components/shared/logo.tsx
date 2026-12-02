import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-9", className)} aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#1e1b4b" />
      <path
        d="M20 9.5c-4.7 0-8.5 3.6-8.5 8.1 0 2.8 1.5 5.1 3.6 6.6.6.4.9 1 .9 1.7V28h8v-2.1c0-.7.3-1.3.9-1.7 2.1-1.5 3.6-3.8 3.6-6.6 0-4.5-3.8-8.1-8.5-8.1Z"
        fill="#f59e0b"
      />
      <path d="M16.5 31h7" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M17.5 18.5 20 21l2.5-2.5" stroke="#1e1b4b" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      {!compact && (
        <div className="leading-tight">
          <p className="text-[15px] font-semibold tracking-tight text-slate-900">BrightMind</p>
          <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">Academy</p>
        </div>
      )}
    </div>
  );
}
