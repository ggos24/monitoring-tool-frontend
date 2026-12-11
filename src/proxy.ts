import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { SITE_COOKIE, safeEqual, sessionToken, sitePassword } from "@/lib/site-auth";

// Site-wide password gate. Pages without the cookie go to /login; the
// server-side admin proxies (/api/admin/*) answer 401. Browser reads go
// straight to the Railway backend and never pass through here.
// SITE_PASSWORD not set → the gate is off (so a deploy before the env var
// is set does not lock everyone out).

const OPEN_PATHS = new Set(["/login", "/api/login"]);

export function proxy(request: NextRequest) {
  const password = sitePassword();
  if (!password) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  if (OPEN_PATHS.has(pathname)) return NextResponse.next();

  const cookie = request.cookies.get(SITE_COOKIE)?.value;
  if (cookie && safeEqual(cookie, sessionToken(password))) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ detail: "Not signed in" }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  if (pathname !== "/") url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
