import { createFileRoute } from "@tanstack/react-router";
import { JournalPage } from "@/components/Pages";
import { getArticles } from "@/server/articles";

export const Route = createFileRoute("/journal/")({
  loader: () => getArticles(),
  component: Journal,
});
function Journal() {
  return <JournalPage articles={Route.useLoaderData()} />;
}
