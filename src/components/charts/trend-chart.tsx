"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type TrendPoint = { label: string; date: string; subject?: string; percent: number };

/**
 * Single-series line chart of test scores (0-100%). Thin 2px line, 8px markers,
 * recessive grid, crosshair + tooltip on hover/tap, and a hidden data table for screen readers.
 */
export function TrendChart({ data, height = 220, className }: { data: TrendPoint[]; height?: number; className?: string }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  // Draw at the real pixel width so labels stay the same size on every screen.
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry?.contentRect.width ?? 0);
      if (w > 0) setW(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = height;
  const pad = { l: 36, r: 16, t: 16, b: 28 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;

  const pts = useMemo(
    () =>
      data.map((d, i) => ({
        ...d,
        x: pad.l + (data.length > 1 ? (i / (data.length - 1)) * iw : iw / 2),
        y: pad.t + ih * (1 - Math.max(0, Math.min(100, d.percent)) / 100),
      })),
    [data, iw, ih, pad.l, pad.t],
  );

  if (!data.length) {
    return <div className={cn("grid h-40 place-items-center rounded-lg bg-slate-50 text-sm text-muted-foreground", className)}>No marks yet</div>;
  }

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p.x - x) < Math.abs(pts[best]!.x - x)) best = i;
    });
    setActive(best);
  }

  const a = active !== null ? pts[active] : null;
  const path = pts.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
  const area = `${path} L${pts[pts.length - 1]!.x},${pad.t + ih} L${pts[0]!.x},${pad.t + ih} Z`;

  return (
    <div ref={ref} className={cn("relative", className)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        className="block max-w-full touch-pan-y select-none"
        role="img"
        aria-labelledby={`${id}-t`}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setActive(null)}
      >
        <title id={`${id}-t`}>Test scores over time</title>
        <defs>
          <linearGradient id={`${id}-g`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 25, 50, 75, 100].map((g) => {
          const y = pad.t + ih * (1 - g / 100);
          return (
            <g key={g}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="#e2e8f0" strokeWidth={1} strokeDasharray={g === 0 ? undefined : "3 4"} />
              <text x={pad.l - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[11px] tabular-nums">
                {g}%
              </text>
            </g>
          );
        })}
        {pts.length > 1 && <path d={area} fill={`url(#${id}-g)`} />}
        {pts.length > 1 && <path d={path} fill="none" stroke="#1d4ed8" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
        {a && <line x1={a.x} x2={a.x} y1={pad.t} y2={pad.t + ih} stroke="#94a3b8" strokeWidth={1} />}
        {pts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={active === i ? 6 : 4.5} fill="#1d4ed8" stroke="#fff" strokeWidth={2} />
        ))}
        {pts.length > 0 && (
          <text x={pts[pts.length - 1]!.x} y={pts[pts.length - 1]!.y - 12} textAnchor="end" className="fill-slate-700 text-[12px] font-semibold tabular-nums">
            {Math.round(pts[pts.length - 1]!.percent)}%
          </text>
        )}
        {pts.map((p, i) =>
          pts.length <= 8 || i % Math.ceil(pts.length / 8) === 0 ? (
            <text key={`x${i}`} x={p.x} y={H - 8} textAnchor="middle" className="fill-slate-400 text-[11px]">
              {p.date.slice(8, 10)}/{p.date.slice(5, 7)}
            </text>
          ) : null,
        )}
      </svg>
      {a && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border bg-card px-3 py-2 text-xs shadow-lg"
          style={{ left: `${(a.x / W) * 100}%`, top: `${(a.y / H) * 100}%`, marginTop: -10 }}
        >
          <p className="font-semibold text-slate-900">{a.label}</p>
          <p className="text-muted-foreground">
            {a.subject ? `${a.subject} · ` : ""}
            {a.date}
          </p>
          <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">{Math.round(a.percent)}%</p>
        </div>
      )}
      <table className="sr-only">
        <caption>Test scores</caption>
        <tbody>
          {data.map((d, i) => (
            <tr key={i}>
              <td>{d.label}</td>
              <td>{d.date}</td>
              <td>{d.percent}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
