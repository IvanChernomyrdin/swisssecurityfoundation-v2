import { createFileRoute } from "@tanstack/react-router";
import { sessionRoute } from "@/server/session.server";

export const Route = createFileRoute("/api/session")({
  server: {
    handlers: {
      GET: ({ request }) => sessionRoute(request, true),
      POST: ({ request }) => sessionRoute(request),
    },
  },
});
