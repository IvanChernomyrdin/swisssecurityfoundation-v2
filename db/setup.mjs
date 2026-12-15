import { readFile } from "node:fs/promises";
import postgres from "postgres";

if (!process.env.DATABASE_URL) throw Error("DATABASE_URL is required");
const read = (file) => readFile(new URL(file, import.meta.url), "utf8");
const sql = postgres(process.env.DATABASE_URL, { max: 1 });
try {
  const ddl = await read("./001_journal.sql");
  const samples = JSON.parse(await read("../src/lib/articles.json"));
  await sql.begin(async (tx) => {
    await tx.unsafe(ddl);
    if (process.argv.includes("--seed")) {
      for (const { key, image, date, ...translations } of samples) {
        await tx`insert into journal_posts (slug, image, translations, published_at)
            values (${key}, ${image}, ${tx.json(translations)}, ${date + "T00:00:00Z"}::timestamptz)
            on conflict (slug) do nothing`;
      }
    }
  });
} finally {
  await sql.end();
}
