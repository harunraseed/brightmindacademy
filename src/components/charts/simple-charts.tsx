import { cn } from "@/lib/utils";

/** Horizontal bars, one per subject. Single hue; the value is printed beside each bar. */
export function BarList({
  data,
  className,
  empty = "No marks yet",
}: {
  data: { label: string; value: number; hint?: string }[];
  className?: string;
  empty?: string;
}) {
  if (!data.length) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className={cn("space-y-3", className)}>
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[minmax(0,7rem)_1fr_3rem] items-center gap-3" title={`${d.label}: ${Math.round(d.value)}%${d.hint ? ` (${d.hint})` : ""}`}>
          <span className="truncate text-sm text-slate-700">{d.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-slate-100">
            <span className="block h-full rounded-full bg-blue-700" style={{ width: `${Math.max(3, Math.min(100, d.value))}%` }} />
          </span>
          <span className="text-right text-sm font-semibold text-slate-900 tabular-nums">{Math.round(d.value)}%</span>
        </li>
      ))}
    </ul>
  );
}

const RING_TONES = {
  blue: "#1d4ed8",
  emerald: "#059669",
  amber: "#d97706",
  rose: "#e11d48",
  sky: "#0284c7",
  slate: "#94a3b8",
} as const;

/** A ring showing one percentage (a stat tile, not a chart). */
export function StatRing({
  value,
  label,
  hint,
  tone = "blue",
  size = 92,
}: {
  value: number | null;
  label: string;
  hint?: string;
  tone?: keyof typeof RING_TONES;
  size?: number;
}) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const v = value === null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 92 92" width={size} height={size} role="img" aria-label={`${label}: ${value === null ? "no data" : `${Math.round(v)}%`}`}>
        <circle cx="46" cy="46" r={r} fill="none" stroke="#eef2f7" strokeWidth="8" />
        <circle
          cx="46"
          cy="46"
          r={r}
          fill="none"
          stroke={value === null ? RING_TONES.slate : RING_TONES[tone]}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${(v / 100) * c} ${c}`}
          transform="rotate(-90 46 46)"
        />
        <text x="46" y="51" textAnchor="middle" className="fill-slate-900 text-[17px] font-semibold tabular-nums">
          {value === null ? "-" : `${Math.round(v)}%`}
        </text>
      </svg>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-900">{label}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}

/** Score distribution for one test (5 bands). */
export function Distribution({ percents }: { percents: number[] }) {
  const bands = [
    { label: "< 40%", from: 0, to: 40 },
    { label: "40-59", from: 40, to: 60 },
    { label: "60-74", from: 60, to: 75 },
    { label: "75-89", from: 75, to: 90 },
    { label: "90+", from: 90, to: 101 },
  ].map((b) => ({ ...b, n: percents.filter((p) => p >= b.from && p < b.to).length }));
  const max = Math.max(1, ...bands.map((b) => b.n));
  return (
    <div className="flex h-36 items-end gap-2" role="img" aria-label="How many students scored in each band">
      {bands.map((b) => (
        <div key={b.label} className="flex flex-1 flex-col items-center gap-1.5" title={`${b.label}: ${b.n} student${b.n === 1 ? "" : "s"}`}>
          <span className="text-xs font-semibold text-slate-700 tabular-nums">{b.n}</span>
          <span className="w-full rounded-t-md bg-blue-700/85" style={{ height: `${(b.n / max) * 88 + 2}px` }} />
          <span className="text-[11px] text-muted-foreground">{b.label}</span>
        </div>
      ))}
    </div>
  );
}
