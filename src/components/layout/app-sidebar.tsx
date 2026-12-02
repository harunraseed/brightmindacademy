"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/shared/logo";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";
import { SignOutButton } from "./sign-out-button";

export function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Desktop (lg+): full sidebar with labels.
 * Tablet (md - lg): slim icon rail.
 * Phone: hidden (bottom nav + top bar take over).
 */
export function AppSidebar({ email }: { email: string }) {
  const isActive = useIsActive();

  return (
    <aside className="sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-sidebar md:flex md:w-[76px] lg:w-64">
      <div className="flex h-16 items-center px-4 lg:px-5">
        <Logo className="hidden lg:flex" />
        <Logo compact className="mx-auto lg:hidden" />
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-3 py-4" aria-label="Main">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              title={label}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                "md:justify-center lg:justify-start",
                active ? "bg-primary text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <Icon className={cn("size-[18px] shrink-0", active ? "text-brand" : "text-slate-400 group-hover:text-slate-600")} />
              <span className="md:sr-only lg:not-sr-only">{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2 border-t p-3">
        <div className="hidden rounded-lg bg-slate-50 px-3 py-2.5 lg:block">
          <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">Signed in as</p>
          <p className="truncate text-sm font-medium text-slate-800" title={email}>
            {email}
          </p>
        </div>
        <SignOutButton className="hidden lg:flex" />
        <SignOutButton iconOnly className="lg:hidden" />
      </div>
    </aside>
  );
}
