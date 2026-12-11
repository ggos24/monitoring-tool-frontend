import { createHmac, timingSafeEqual } from "node:crypto";

// One shared password for the whole site (env SITE_PASSWORD, server-only).
// The cookie holds an HMAC of a fixed label keyed by the password, never the
// password itself; changing the password logs everyone out.

export const SITE_COOKIE = "u24_site";
export const SITE_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/** The password, or null when the gate is off (env var not set). */
export function sitePassword(): string | null {
  const value = process.env.SITE_PASSWORD;
  return value && value.length > 0 ? value : null;
}

export function sessionToken(password: string): string {
  return createHmac("sha256", password).update("u24-pulse-site-v1").digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** A same-site path to return to after login; anything else → "/". */
export function safeNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/";
  return raw;
}
