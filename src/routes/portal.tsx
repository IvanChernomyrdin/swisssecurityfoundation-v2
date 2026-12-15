import { createFileRoute } from "@tanstack/react-router";
import { PortalPage } from "@/components/Portal";

export const Route = createFileRoute("/portal")({ component: PortalPage });
