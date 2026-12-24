import { createHash, timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";

export const config = { matcher: ["/manage", "/manage/:path*"] };

/**
 * The admin address contains a private word (ADMIN_PATH), so nobody finds it by guessing: any other word is a normal 404.
 * That only hides it. What protects the shop is the login, which the Java server checks on every request.
 */
export function proxy(request: NextRequest) {
  const secret = process.env.ADMIN_PATH ?? "";
  const word = request.nextUrl.pathname.split("/")[2] ?? "";
  if (secret.length >= 8 && timingSafeEqual(hash(word), hash(secret))) return NextResponse.next();
  return NextResponse.rewrite(new URL("/page-not-found", request.url));
}

const hash = (s: string) => createHash("sha256").update(s).digest();
