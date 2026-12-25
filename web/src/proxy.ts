import { NextResponse, type NextRequest } from "next/server";
import { apiHeaders } from "./lib/visitor";

/** Everything under /api that next.config.ts passes on to the Java server gets the visitor's address in a form Java can trust. */
export function proxy(request: NextRequest) {
  return NextResponse.next({ request: { headers: apiHeaders(request.headers) } });
}

// Uploads have their own route: a proxy would keep the whole file in memory and cut it off at 10 MB
export const config = { matcher: "/api/((?!admin/media).*)" };
