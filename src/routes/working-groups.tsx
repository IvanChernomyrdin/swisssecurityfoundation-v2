import { createFileRoute } from "@tanstack/react-router";
import { GroupsPage } from "@/components/Pages";

export const Route = createFileRoute("/working-groups")({
  component: GroupsPage,
});
