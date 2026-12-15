import { createServerFn } from "@tanstack/react-start";

export const getArticles = createServerFn({ method: "GET" }).handler(
  async () => {
    const { readJournal } = await import("./journal.server");
    return readJournal();
  },
);
