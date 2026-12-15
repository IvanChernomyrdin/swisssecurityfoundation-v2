import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";

export const Route = createFileRoute("/api/markets")({
  server: {
    handlers: {
      GET: async () => {
        const base =
          env.MARKET_API_URL ||
          (import.meta.env.DEV ? "http://127.0.0.1:8080" : "");
        if (base) {
          try {
            const res = await fetch(new URL("/v1/markets", base), {
              signal: AbortSignal.timeout(4200),
              redirect: "manual",
            });
            if (res.ok)
              return Response.json(await res.json(), {
                headers: { "Cache-Control": "no-store" },
              });
          } catch {
            /* The browser can still use the labelled offline catalogue. */
          }
        }
        return Response.json({}, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
