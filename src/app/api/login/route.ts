import { NextResponse } from "next/server";

import {
  SITE_COOKIE,
  SITE_COOKIE_MAX_AGE,
  safeEqual,
  sessionToken,
  sitePassword,
} from "@/lib/site-auth";

export async function POST(request: Request) {
  const password = sitePassword();
  if (!password) return NextResponse.json({ ok: true });

  let given = "";
  try {
    const body = (await request.json()) as { password?: unknown };
    if (typeof body.password === "string") given = body.password;
  } catch {
    // empty or bad body → wrong password
  }

  if (!safeEqual(given, password)) {
    // Slow down guessing a little.
    await new Promise((resolve) => setTimeout(resolve, 700));
    return NextResponse.json({ detail: "Wrong password" }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SITE_COOKIE, sessionToken(password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SITE_COOKIE_MAX_AGE,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SITE_COOKIE);
  return response;
}
