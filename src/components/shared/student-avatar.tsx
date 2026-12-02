import { gradeStyle } from "@/lib/constants";
import { initials } from "@/lib/format";
import type { Grade } from "@/lib/types";
import { cn } from "@/lib/utils";

export function StudentAvatar({ name, grade, className }: { name: string; grade: Grade; className?: string }) {
  const style = gradeStyle(grade);
  return (
    <div
      aria-hidden="true"
      title={style.label}
      className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", style.avatar, className)}
    >
      {initials(name)}
    </div>
  );
}
