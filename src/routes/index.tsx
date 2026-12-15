import { createFileRoute } from "@tanstack/react-router";
import { Hero } from "@/components/Hero";
import { useSiteControls } from "@/lib/site-controls";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const { dark, contact } = useSiteControls();
  return <Hero dark={dark} contact={contact} />;
}
