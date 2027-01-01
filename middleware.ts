import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const EXACT_PUBLIC_PATHS = new Set([
  "/",
  "/pricing",
  "/login",
  "/signup",
  "/forgot-password",
  "/privacy-policy",
  "/terms-of-service",
  "/data-deletion",
  "/help-support",
  "/sitemap.xml",
  "/robots.txt",
  "/favicon.ico",
  "/manifest.json",
  "/auth/callback",
  "/auth/link-account",
  "/workspaces/invite",
  "/whatsapp/callback",
  "/meta/callback",
]);

const BOUNDARY_PUBLIC_PREFIXES = [
  "/tools",
  "/forgot-password",
  "/_next",
  "/images",
  "/fonts",
  "/icons",
];

function isPublicRoute(pathname: string): boolean {
  if (EXACT_PUBLIC_PATHS.has(pathname)) return true;
  return BOUNDARY_PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (isPublicRoute(path)) {
    return NextResponse.next();
  }

  // Only trust server-issued HTTP-only session cookies, never client-created markers
  const hasServerSession = Boolean(
    request.cookies.get("token")?.value ||
      request.cookies.get("sol_access_token")?.value ||
      request.cookies.get("sol_refresh_token")?.value,
  );

  if (!hasServerSession) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("returnTo", path);
    const response = NextResponse.redirect(loginUrl);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.svg|.*\\.png|.*\\.jpg|.*\\.ico).*)",
  ],
};
