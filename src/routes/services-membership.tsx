import { createFileRoute } from "@tanstack/react-router";
import { ServicesPage } from "@/components/Pages";

export const Route = createFileRoute("/services-membership")({
  component: ServicesPage,
});
