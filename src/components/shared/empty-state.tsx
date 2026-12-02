import { cn } from "@/lib/utils";

type Illustration = "calendar" | "students" | "fees" | "relax" | "search";

export function EmptyState({
  illustration,
  title,
  description,
  action,
  className,
  compact,
}: {
  illustration: Illustration;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "gap-2 px-4 py-8" : "gap-3 px-6 py-14",
        className,
      )}
    >
      <EmptyIllustration name={illustration} className={compact ? "h-20" : "h-28"} />
      <div className="max-w-sm space-y-1">
        <p className="font-semibold text-slate-900">{title}</p>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

function EmptyIllustration({ name, className }: { name: Illustration; className?: string }) {
  const common = { className: cn("w-auto", className), viewBox: "0 0 160 120", fill: "none", "aria-hidden": true };
  switch (name) {
    case "calendar":
      return (
        <svg {...common}>
          <ellipse cx="80" cy="108" rx="52" ry="6" fill="#eef2ff" />
          <rect x="34" y="22" width="92" height="78" rx="12" fill="#fff" stroke="#c7d2fe" strokeWidth="2" />
          <rect x="34" y="22" width="92" height="20" rx="12" fill="#e0e7ff" />
          <rect x="54" y="14" width="6" height="16" rx="3" fill="#6366f1" />
          <rect x="100" y="14" width="6" height="16" rx="3" fill="#6366f1" />
          {[0, 1, 2, 3].map((c) =>
            [0, 1, 2].map((r) => (
              <rect key={`${c}-${r}`} x={46 + c * 18} y={52 + r * 15} width="12" height="9" rx="3" fill={c === 2 && r === 1 ? "#f59e0b" : "#eef2ff"} />
            )),
          )}
          <circle cx="122" cy="88" r="14" fill="#1e1b4b" />
          <path d="M122 81v7l5 3" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "students":
      return (
        <svg {...common}>
          <ellipse cx="80" cy="108" rx="56" ry="6" fill="#eef2ff" />
          <circle cx="56" cy="46" r="14" fill="#dbeafe" />
          <path d="M32 96c0-14 10.7-24 24-24s24 10 24 24" fill="#dbeafe" />
          <circle cx="104" cy="46" r="14" fill="#ede9fe" />
          <path d="M80 96c0-14 10.7-24 24-24s24 10 24 24" fill="#ede9fe" />
          <circle cx="80" cy="40" r="17" fill="#d1fae5" stroke="#fff" strokeWidth="3" />
          <path d="M50 100c0-17 13.4-29 30-29s30 12 30 29" fill="#d1fae5" stroke="#fff" strokeWidth="3" />
          <path d="M66 26 80 19l14 7-14 7-14-7Z" fill="#1e1b4b" />
          <path d="M94 26v8" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "fees":
      return (
        <svg {...common}>
          <ellipse cx="80" cy="108" rx="52" ry="6" fill="#eef2ff" />
          <rect x="40" y="18" width="70" height="84" rx="10" fill="#fff" stroke="#c7d2fe" strokeWidth="2" />
          <rect x="52" y="32" width="34" height="6" rx="3" fill="#e0e7ff" />
          <rect x="52" y="46" width="46" height="5" rx="2.5" fill="#eef2ff" />
          <rect x="52" y="57" width="40" height="5" rx="2.5" fill="#eef2ff" />
          <rect x="52" y="68" width="46" height="5" rx="2.5" fill="#eef2ff" />
          <circle cx="112" cy="80" r="20" fill="#f59e0b" />
          <path d="M104 72h16M104 78h16M108 72c8 0 8 12 0 12l10 8" stroke="#1e1b4b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "relax":
      return (
        <svg {...common}>
          <ellipse cx="80" cy="108" rx="52" ry="6" fill="#ecfdf5" />
          <circle cx="80" cy="56" r="38" fill="#ecfdf5" />
          <path d="M60 58c6 8 34 8 40 0" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
          <path d="M64 44c2-3 7-3 9 0M87 44c2-3 7-3 9 0" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
          <path d="M118 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z" fill="#f59e0b" />
          <path d="M36 30l2 4 4 2-4 2-2 4-2-4-4-2 4-2 2-4Z" fill="#a5b4fc" />
        </svg>
      );
    case "search":
      return (
        <svg {...common}>
          <ellipse cx="80" cy="108" rx="48" ry="6" fill="#eef2ff" />
          <circle cx="72" cy="54" r="28" fill="#fff" stroke="#c7d2fe" strokeWidth="4" />
          <path d="m93 75 20 20" stroke="#1e1b4b" strokeWidth="8" strokeLinecap="round" />
          <path d="M62 50h20M62 60h12" stroke="#e0e7ff" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
  }
}
