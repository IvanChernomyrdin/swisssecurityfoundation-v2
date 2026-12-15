import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage } from "@/components/PolicyPage";

export const Route = createFileRoute("/accessibility")({
  component: () => <PolicyPage kind="access" />,
});
