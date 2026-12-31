import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Visitors who are not logged in see the landing page at "/".
 * Only scripts carrying this request's one-time code may run (blocks injected scripts).
 */
export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const devOnly = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${devOnly}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const landing = request.nextUrl.clone();
  landing.pathname = "/welcome";
  const isVisitor = request.nextUrl.pathname === "/" && !getSessionCookie(request);
  const response = isVisitor
    ? NextResponse.rewrite(landing, { request: { headers } })
    : NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = { matcher: ["/((?!api|_next/static|_next/image|icon.svg).*)"] };
