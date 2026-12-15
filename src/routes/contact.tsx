import { createFileRoute } from "@tanstack/react-router";
import { ContactPage } from "@/components/Pages";

export const Route = createFileRoute("/contact")({ component: ContactPage });
