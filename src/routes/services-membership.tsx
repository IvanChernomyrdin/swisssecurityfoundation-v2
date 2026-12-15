import { createFileRoute } from "@tanstack/react-router";
import { ServicesPage } from "@/components/Pages";

export const Route = createFileRoute("/services-membership")({
  validateSearch: (input: Record<string, unknown>): { topic?: string } =>
    typeof input.topic === "string" ? { topic: input.topic } : {},
  component: Services,
});

function Services() {
  const { topic } = Route.useSearch();
  return <ServicesPage topic={topic} />;
}
