import { createFileRoute } from "@tanstack/react-router";
import { TeamPage } from "@/components/Pages";

export const Route = createFileRoute("/team")({ component: TeamPage });
