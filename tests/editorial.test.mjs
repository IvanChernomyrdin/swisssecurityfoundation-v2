import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { selectArticles } from "../src/lib/article.ts";
import { readJournal } from "../src/server/journal.server.ts";
import { languages, translator } from "../src/lib/content.ts";

const posts = await readJournal("");
test("journal contains dated multilingual articles with public research links", async () => {
  assert.ok(posts.length >= 7);
  assert.equal(new Set(posts.map((p) => p.key)).size, posts.length);
  for (const article of posts) {
    assert.equal(new URL(article.source.url).protocol, "https:");
    assert.equal(
      new Date(article.date).toISOString().slice(0, 10),
      article.date,
    );
    for (const lang of Object.keys(languages))
      assert.ok(article[lang].body.length >= 3);
    await readFile("public/assets/" + article.image + ".webp");
  }
});

test("filters include body and source, ignoring accents and case", () => {
  const match = (lang, q, category = "") =>
    selectArticles(posts, lang, q, category, "latest").map((a) => a.key);
  assert.deepEqual(match("fr", "RECUPERATION"), ["recovery-contacts"]);
  assert.deepEqual(match("de", "enisa 4.875"), ["reading-enisa"]);
  assert.deepEqual(match("en", "ENISA", "Digital assets"), []);
  assert.deepEqual(match("zh", "账户恢复"), ["recovery-contacts"]);
  assert.ok(match("it", "", "Investigation").includes("evidence-handover"));
});

test("sorting is locale aware and leaves the input order untouched", () => {
  const before = posts.map((a) => a.key);
  const sorted = (order) => selectArticles(posts, "it", "", "", order);
  assert.deepEqual(sorted("latest"), sorted("oldest").reverse());
  const titles = sorted("alphabet").map((a) => a.it.title);
  assert.deepEqual(
    titles,
    [...titles].sort((a, b) => a.localeCompare(b, "it")),
  );
  assert.deepEqual(
    posts.map((a) => a.key),
    before,
  );
});

test("all profiles have translated introductions and fuller biographies", () => {
  for (const lang of Object.keys(languages)) {
    const t = translator(lang);
    for (let i = 1; i <= 6; i++) {
      assert.ok(t("role" + i) && t("short" + i));
      assert.ok(t("bio" + i).length > t("short" + i).length);
    }
  }
});

test("public contact links point to the selected chat", async () => {
  const { publicContacts } = await import("../src/lib/site.ts");
  assert.equal(publicContacts.telegramChat, "https://t.me/chernomyrdinjj");
});

test("portal and form outcomes have labels in every locale", () => {
  for (const lang of Object.keys(languages)) {
    const t = translator(lang);
    for (const key of [
      "signIn",
      "username",
      "password",
      "continueLabel",
      "showDemo",
      "hideDemo",
      "supportLabel",
      "caseFile",
      "evidence",
      "report",
      "openDemo",
      "telegramChat",
      "sendSuccess",
      "thanks",
      "reviewFields",
      "sendError",
      "sendInvalid",
      "sendRate",
      "sendFailed",
      "sendUnavailable",
      "backToForm",
    ]) {
      assert.ok(t(key)?.trim(), lang + "/" + key);
    }
  }
});
