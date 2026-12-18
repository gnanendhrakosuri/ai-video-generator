import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

const PROTECTED_PAGE_PREFIXES = [
  "/dashboard",
  "/projects",
  "/ideas",
  "/calendar",
  "/accounts",
  "/settings",
  "/admin",
];

const PROTECTED_API_PREFIXES = [
  "/api/projects",
  "/api/ideas",
  "/api/social",
  "/api/calendar",
  "/api/users",
  "/api/admin",
];

const AUTH_PAGES = ["/login", "/register"];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  // Redirect authenticated users away from /login and /register
  if (AUTH_PAGES.includes(pathname) && session) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // Protect API routes
  if (matchesPrefix(pathname, PROTECTED_API_PREFIXES)) {
    if (!session) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required.",
          },
        },
        { status: 401 }
      );
    }

    if (
      (pathname === "/api/admin" || pathname.startsWith("/api/admin/")) &&
      session.role !== "admin"
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "FORBIDDEN",
            message: "Administrator access required.",
          },
        },
        { status: 403 }
      );
    }

    return NextResponse.next();
  }

  // Protect Dashboard & Studio pages
  if (matchesPrefix(pathname, PROTECTED_PAGE_PREFIXES)) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      const nextTarget = request.nextUrl.search
        ? `${pathname}${request.nextUrl.search}`
        : pathname;
      loginUrl.searchParams.set("next", nextTarget);
      return NextResponse.redirect(loginUrl);
    }

    if (
      (pathname === "/admin" || pathname.startsWith("/admin/")) &&
      session.role !== "admin"
    ) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/register",
    "/dashboard/:path*",
    "/projects/:path*",
    "/ideas/:path*",
    "/calendar/:path*",
    "/accounts/:path*",
    "/settings/:path*",
    "/admin/:path*",
    "/api/projects/:path*",
    "/api/ideas/:path*",
    "/api/social/:path*",
    "/api/calendar/:path*",
    "/api/users/:path*",
    "/api/admin/:path*",
  ],
};
