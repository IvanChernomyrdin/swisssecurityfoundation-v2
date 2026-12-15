import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { handleContact } from "@/server/contact.server";

export const Route = createFileRoute("/api/contact")({
  server: { handlers: { POST: ({ request }) => handleContact(request, env) } },
});
