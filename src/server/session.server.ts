import { env } from "cloudflare:workers";

const local = (url: URL) =>
  ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
const reject = (status: number) =>
  Response.json(
    {},
    { status, headers: { "Cache-Control": "private, no-store" } },
  );

// Only forward portal-specific fields to the configured backend. Never forward the site's
// entire Cookie header, Authorization or third-party API keys.
export async function sessionRoute(
  request: Request,
  readOnly = false,
  resource: "session" | "wallet" = "session",
) {
  const post = !readOnly && request.method === "POST";
  const here = new URL(request.url);
  const dev = import.meta.env.DEV && local(here);
  if (!dev && here.protocol !== "https:") return reject(403);
  const base = env.PORTAL_API_URL || (dev ? "http://127.0.0.1:8080" : "");
  if (!base) return reject(503);
  const headers = new Headers({ "X-Arven-Portal": "1" });
  if (dev && here.protocol === "http:") headers.set("X-Arven-Local", "1");
  const sid = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)ard_session=([\w-]{43})(?:;|$)/)?.[1];
  if (sid) headers.set("Cookie", "ard_session=" + sid);
  if (!post && !sid) return reject(401);
  let body: ArrayBuffer | undefined;
  try {
    const target = new URL("/v1/" + resource, base);
    if (
      target.protocol !== "https:" &&
      !(dev && local(target) && target.protocol === "http:")
    )
      return reject(503);
    if (post) {
      if (
        request.headers.get("origin") !== here.origin ||
        request.headers.get("x-ard") !== "1" ||
        request.headers.get("content-type") !== "application/json"
      )
        return reject(403);
      if (
        env.PORTAL_LIMIT &&
        !(
          await env.PORTAL_LIMIT.limit({
            key: request.headers.get("CF-Connecting-IP") || "local",
          })
        ).success
      )
        return reject(429);
      const reader = request.body?.getReader();
      if (!reader) return reject(400);
      const bytes = new Uint8Array(8192);
      let n = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (n + value.byteLength > bytes.length) {
          await reader.cancel();
          return reject(413);
        }
        bytes.set(value, n);
        n += value.byteLength;
      }
      body = bytes.slice(0, n).buffer;
      headers.set("Content-Type", "application/json");
    }
    const result = await fetch(target, {
      method: post ? "POST" : "GET",
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(8500),
    });
    if (!result.ok)
      return reject(
        [400, 401, 403, 409, 422, 424, 429].includes(result.status)
          ? result.status
          : 503,
      );
    const out = new Headers({
      "Cache-Control": "private, no-store",
      "Content-Type": "application/json",
      "X-Content-Type-Options": "nosniff",
    });
    const cookie = result.headers.get("set-cookie");
    if (resource === "session" && post && cookie?.startsWith("ard_session="))
      out.set("Set-Cookie", cookie);
    return new Response(result.status === 204 ? null : result.body, {
      status: result.status,
      headers: out,
    });
  } catch {
    return reject(503);
  }
}
