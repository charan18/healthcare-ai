import { NextResponse, type NextRequest } from "next/server";

import { auth0 } from "@/lib/auth0";

/**
 * Session boundary (ADR-0005).
 *
 * The Auth0 middleware mounts the SDK routes (/auth/login,
 * /auth/callback, /auth/logout, /auth/profile, /auth/access-token) and
 * keeps the session rolling. The /account area additionally requires
 * an active session — unauthenticated requests go to Universal Login
 * and return here afterwards.
 */
export async function middleware(request: NextRequest) {
  const authResponse = await auth0.middleware(request);

  if (request.nextUrl.pathname.startsWith("/auth")) {
    return authResponse;
  }

  const protectedPrefixes = ["/account", "/workforce"];
  if (
    protectedPrefixes.some((prefix) =>
      request.nextUrl.pathname.startsWith(prefix),
    )
  ) {
    const session = await auth0.getSession(request);
    if (!session) {
      const loginUrl = new URL("/auth/login", request.url);
      loginUrl.searchParams.set("returnTo", request.nextUrl.pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return authResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
