import { createFileRoute, notFound } from "@tanstack/react-router";
import { ArticlePage } from "@/components/Pages";
import { getArticles } from "@/server/articles";

export const Route = createFileRoute("/journal/$slug")({
  loader: async ({ params }) => {
    const article = (await getArticles()).find(
      (item) => item.key === params.slug,
    );
    if (!article) throw notFound();
    return article;
  },
  component: Article,
});
function Article() {
  return <ArticlePage article={Route.useLoaderData()} />;
}
