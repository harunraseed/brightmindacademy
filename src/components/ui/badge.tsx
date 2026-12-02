import * as React from "react";
import { cn } from "@/lib/utils";

function Badge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap",
        "bg-slate-100 text-slate-700 ring-slate-500/20",
        className,
      )}
      {...props}
    />
  );
}

export { Badge };
