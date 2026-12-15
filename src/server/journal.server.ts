import fallback from "../lib/articles.json" with { type: "json" };
import type { Article } from "../lib/article";

const references = new Map(fallback.map((post) => [post.key, post.source]));

function validArticle(record: Article) {
  return (
    ["records", "traces", "control"].includes(record.image) &&
    typeof record.key === "string" &&
    (["en", "de", "ru", "zh", "fr", "it"] as const).every((lang) => {
      const post = record[lang];
      return (
        post &&
        typeof post.title === "string" &&
        typeof post.category === "string" &&
        Array.isArray(post.body) &&
        post.body.every((p) => typeof p === "string")
      );
    })
  );
}

export async function readJournal(
  url = process.env.DATABASE_URL,
): Promise<Article[]> {
  if (!url) return fallback;
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, { max: 1, fetch_types: false, connect_timeout: 3 });
  try {
    const rows = await sql<Article[]>`
      select slug as key, image, to_char(published_at at time zone 'UTC', 'YYYY-MM-DD') as date,
             translations->'source' as source, translations->'en' as en,
             translations->'de' as de, translations->'ru' as ru,
             coalesce(translations->'zh',translations->'en') as zh,
             coalesce(translations->'fr',translations->'en') as fr,
             coalesce(translations->'it',translations->'en') as it
      from journal_posts
      where published_at <= now()
      order by published_at desc, slug
    `.simple();
    return rows.filter(validArticle).map((row) => {
      const link = row.source;
      const valid =
        link &&
        typeof link.name === "string" &&
        typeof link.url === "string" &&
        URL.canParse(link.url) &&
        new URL(link.url).protocol === "https:";
      return { ...row, source: valid ? link : references.get(row.key) };
    });
  } catch {
    console.error("Journal lookup failed. Serving editorial defaults.");
    return fallback;
  } finally {
    await sql.end({ timeout: 1 });
  }
}
