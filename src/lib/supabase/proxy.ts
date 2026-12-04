import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Pages for signed-out people. Signed-in people are sent to their home page instead. */
const GUEST_ONLY = ["/login", "/forgot-password"];
/** Pages anyone may open, signed in or not. */
const OPEN_PATHS = ["/auth/confirm", "/account-disabled", "/share"];
/** The only areas a student account may open (everything else redirects to /student). */
const STUDENT_ALLOWED = ["/student", "/change-password", "/reset-password", "/auth", "/account-disabled", "/api/reports", "/share"];

const matches = (pathname: string, list: string[]) => list.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Do not put code between createServerClient and getUser(): it refreshes the session.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;
  const isGuestOnly = matches(pathname, GUEST_ONLY);
  const isOpen = matches(pathname, OPEN_PATHS);

  if (!user) {
    if (isGuestOnly || isOpen) return response;
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (pathname !== "/") url.searchParams.set("next", `${pathname}${search}`);
    return redirectWithCookies(url, response);
  }

  // The role in the token is only used to pick the right area quickly.
  // Pages, server actions and the database all check the real role again.
  const role = (user.app_metadata as { role?: string } | undefined)?.role;
  const home = role === "student" ? "/student" : "/dashboard";

  if (isGuestOnly || pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = home;
    url.search = "";
    return redirectWithCookies(url, response);
  }
  if (role === "student" && !matches(pathname, STUDENT_ALLOWED)) {
    const url = request.nextUrl.clone();
    url.pathname = "/student";
    url.search = "";
    return redirectWithCookies(url, response);
  }
  if (role !== "student" && matches(pathname, ["/student"])) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return redirectWithCookies(url, response);
  }

  return response;
}

function redirectWithCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url);
  from.cookies.getAll().forEach((c) => redirect.cookies.set(c));
  return redirect;
}
