import type { Lang } from "./content";

export type Article = {
  key: string;
  image: string;
  date: string;
  source?: { name: string; url: string };
} & Record<Lang, { title: string; category: string; body: string[] }>;

export function selectArticles(
  articles: Article[],
  language: Lang,
  query: string,
  category: string,
  order: string,
) {
  const clean = (value: string) =>
    value.toLocaleLowerCase(language).normalize("NFD").replace(/\p{M}/gu, "");
  const terms = clean(query).trim().split(/\s+/);
  return articles
    .filter((article) => {
      if (category && article.en.category !== category) return false;
      const text = article[language];
      const haystack = clean(
        [text.title, text.category, ...text.body, article.source?.name].join(
          " ",
        ),
      );
      return terms.every((term) => haystack.includes(term));
    })
    .sort((a, b) => {
      if (order === "alphabet")
        return a[language].title.localeCompare(b[language].title, language);
      return (
        (order === "oldest" ? 1 : -1) * a.date.localeCompare(b.date) ||
        a.key.localeCompare(b.key)
      );
    });
}
