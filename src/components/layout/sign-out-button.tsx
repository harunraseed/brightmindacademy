import { LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

export function SignOutButton({ className, iconOnly }: { className?: string; iconOnly?: boolean }) {
  return (
    <form action="/auth/signout" method="post">
      <button
        type="submit"
        title="Sign out"
        className={cn(
          "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-700",
          iconOnly && "justify-center px-0",
          className,
        )}
      >
        <LogOut className="size-[18px]" />
        <span className={cn(iconOnly && "sr-only")}>Sign out</span>
      </button>
    </form>
  );
}
