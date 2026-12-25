import { apiHeaders } from "@/lib/visitor";

/**
 * Photo and video uploads. Everything else under /api goes to the Java server through
 * the rewrite in next.config.ts, but Next.js cuts rewritten requests off at 10 MB and
 * keeps them in memory. This hands the file over piece by piece instead.
 */
const MAX_BYTES = 55 * 1024 * 1024; // 50 MB file plus the form around it; Java checks the file itself

const refuse = (status: number, message: string) => Response.json({ error: message }, { status });

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return refuse(401, "Please sign in again.");

  const length = Number(request.headers.get("content-length"));
  if (!length) return refuse(411, "The upload arrived without a size.");
  if (length > MAX_BYTES) return refuse(413, "That file is too big. Videos can be up to 50 MB.");

  const headers = new Headers({ authorization });
  const known = apiHeaders(request.headers);
  for (const name of ["content-type", "content-length", "x-real-ip", "x-proxy-key"]) {
    const value = known.get(name);
    if (value) headers.set(name, value);
  }

  try {
    const answer = await fetch(`${process.env.API_URL}/api/admin/media`, {
      method: "POST",
      headers,
      body: request.body,
      duplex: "half", // needed by Node to send a stream
      signal: AbortSignal.timeout(180_000),
    } as RequestInit);
    return new Response(answer.body, {
      status: answer.status,
      headers: { "content-type": answer.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return refuse(502, "The upload did not finish. Please try again.");
  }
}
