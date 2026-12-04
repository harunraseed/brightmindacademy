import Image from "next/image";
import { cn } from "@/lib/utils";

/** The round BrightMind Academy crest. */
export function LogoMark({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <span className={cn("relative inline-block size-9 shrink-0 overflow-hidden rounded-full bg-white", className)}>
      <Image
        src="/brand/logo-192.png"
        alt="BrightMind Academy"
        fill
        sizes="(max-width: 768px) 96px, 128px"
        priority={priority}
        className="object-contain"
      />
    </span>
  );
}

export function Logo({
  className,
  compact = false,
  inverted = false,
  subtitle = "Academy",
}: {
  className?: string;
  compact?: boolean;
  inverted?: boolean;
  subtitle?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className={compact ? "size-10" : undefined} />
      {!compact && (
        <div className="leading-tight">
          <p className={cn("text-[15px] font-semibold tracking-tight", inverted ? "text-white" : "text-slate-900")}>BrightMind</p>
          <p className={cn("text-[11px] font-medium tracking-wide uppercase", inverted ? "text-blue-200" : "text-slate-500")}>
            {subtitle}
          </p>
        </div>
      )}
    </div>
  );
}
