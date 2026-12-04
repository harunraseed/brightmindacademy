"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useIsActive } from "./app-sidebar";
import { navFor, type NavVariant } from "./nav-items";
import { SignOutButton } from "./sign-out-button";

export function MobileTopBar({ variant }: { variant: NavVariant }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card/90 px-4 backdrop-blur md:hidden">
      <Logo subtitle={variant === "student" ? "Student portal" : "Academy"} />
      <SignOutButton iconOnly className="size-10 rounded-full" />
    </header>
  );
}

export function MobileBottomNav({ variant, name }: { variant: NavVariant; name: string }) {
  const isActive = useIsActive();
  const [open, setOpen] = useState(false);
  const items = navFor(variant);
  const primary = items.filter((i) => i.primary).slice(0, 4);
  const moreActive = items.some((i) => !primary.includes(i) && isActive(i.href));

  const tab = (active: boolean) =>
    cn("flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition", active ? "text-primary" : "text-slate-500");
  const pill = (active: boolean) =>
    cn("grid h-7 w-12 place-items-center rounded-full transition", active ? "bg-primary text-brand" : "text-slate-400");

  return (
    <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur md:hidden">
      <ul className="grid grid-cols-5">
        {primary.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} className={tab(active)}>
                <span className={pill(active)}>
                  <Icon className="size-[18px]" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
        <li>
          <Sheet open={open} onOpenChange={setOpen}>
            <button type="button" onClick={() => setOpen(true)} className={tab(moreActive)} aria-haspopup="dialog">
              <span className={pill(moreActive)}>
                <Menu className="size-[18px]" />
              </span>
              More
            </button>
            <SheetContent side="bottom" aria-describedby={undefined}>
              <SheetHeader>
                <SheetTitle>{name}</SheetTitle>
              </SheetHeader>
              <ul className="grid grid-cols-3 gap-2 overflow-y-auto p-4">
                {items.map(({ href, label, icon: Icon }) => {
                  const active = isActive(href);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={() => setOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex flex-col items-center gap-2 rounded-xl border p-3 text-center text-xs font-medium transition",
                          active ? "border-primary bg-primary text-white" : "bg-card text-slate-700 hover:bg-slate-50",
                        )}
                      >
                        <Icon className={cn("size-5", active ? "text-brand" : "text-slate-500")} />
                        {label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div className="border-t p-4">
                <SignOutButton className="justify-center border" />
              </div>
            </SheetContent>
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}
