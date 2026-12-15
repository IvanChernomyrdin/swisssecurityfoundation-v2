import { createFileRoute } from "@tanstack/react-router";
import { sessionRoute } from "@/server/session.server";

export const Route = createFileRoute("/api/wallet")({
  server: {
    handlers: {
      GET: ({ request }) => sessionRoute(request, true, "wallet"),
      POST: ({ request }) => sessionRoute(request, false, "wallet"),
    },
  },
});
