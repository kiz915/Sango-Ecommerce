/**
 * The hosting's edge tells this server who the visitor is. Java hears it from us as X-Real-IP, and believes it
 * because of PROXY_KEY. Without PROXY_KEY the headers stay as they came.
 * The edge's own headers must not travel on: Render refuses a request that already carries CF-Connecting-IP.
 */
export function apiHeaders(incoming: Headers) {
  const headers = new Headers(incoming);
  const key = process.env.PROXY_KEY;
  headers.delete("x-proxy-key");
  if (!key) return headers;
  const visitor = headers.get("cf-connecting-ip");
  for (const name of [...headers.keys()]) if (/^(cf-|x-forwarded-|true-client-ip$|x-real-ip$|cdn-loop$|forwarded$)/.test(name)) headers.delete(name);
  if (visitor) {
    headers.set("x-real-ip", visitor);
    headers.set("x-proxy-key", key);
  }
  return headers;
}
