import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS = [
  "/",
  "/login",
  "/signup",
  "/forgot-password",
  "/privacy-policy",
  "/terms-of-service",
  "/data-deletion",
  "/help-support",
  "/tools",
  "/_next",
  "/favicon.ico",
  "/robots.txt",
  "/manifest.json",
  "/images",
  "/fonts",
  "/icons",
];

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  const isPublicPath =
    path === "/" ||
    PUBLIC_PATHS.some((publicPath) => publicPath !== "/" && path.startsWith(publicPath));

  const hasToken = Boolean(
    request.cookies.get("token")?.value ||
      request.cookies.get("bizwapp_session")?.value
  );

  if (!isPublicPath && !hasToken) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|.*\\.svg|.*\\.png|.*\\.jpg|.*\\.ico).*)",
  ],
};
