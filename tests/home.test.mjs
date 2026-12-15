import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { cameraAt, cameraProgress, route } from "../src/lib/climb.ts";
import { buildTerrain } from "../src/lib/terrain.ts";
import { topics, translator, menuLanguages } from "../src/lib/content.ts";
import { readJournal } from "../src/server/journal.server.ts";
import { handleContact } from "../src/server/contact.server.ts";

test("all ascent stops have translations, valid pages and different camera positions", async () => {
  const keys = Object.keys(
    JSON.parse(await readFile("src/lib/messages/en.json", "utf8")),
  );
  for (const language of menuLanguages) {
    const t = translator(language);
    for (const key of keys) assert.ok(t(key)?.trim(), language + "/" + key);
  }
  for (const { id } of route) await readFile("src/routes/" + id + ".tsx");
  assert.equal(
    new Set(route.map((point) => point.eye.join(","))).size,
    route.length,
  );
  assert.deepEqual(cameraAt(-1), cameraAt(0));
  assert.deepEqual(cameraAt(4), cameraAt(3));
});

test("each service stop links to the matching translated service", () => {
  for (const language of [...menuLanguages, "ru"]) {
    const t = translator(language);
    const entries = topics(t);
    assert.deepEqual(
      route.slice(1).map((point) => point.topic),
      entries.map((entry) => entry.id),
    );
    for (const point of route.slice(1)) {
      assert.equal(point.id, "services-membership");
      assert.equal(
        t(point.title),
        entries.find((entry) => entry.id === point.topic).title,
      );
      assert.ok(t(point.label).trim());
    }
  }
});

test("camera stops within one second and can reverse from a partial transition", () => {
  const mid = cameraProgress(0, 3, 0.45);
  assert.ok(Math.abs(mid - 1.5) < 0.001);
  assert.equal(cameraProgress(mid, 0, 0), mid);
  assert.equal(cameraProgress(mid, 0, 1), 0);
  assert.equal(cameraProgress(0, 3, 1), 3);
  assert.ok(cameraProgress(0, 1, 0.05) < 0.05);
});

test("the mountain contains measured elevations and upward facing terrain", async () => {
  const bytes = await readFile("public/assets/cervin.bin");
  const geometry = buildTerrain(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    2,
  );
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const summitIndex = 112 * 225 + 112;
  assert.equal(position.count, 225 * 225);
  assert.ok(position.getY(summitIndex) > 1.47);
  assert.ok(normal.getY(summitIndex) > 0);
  assert.ok(geometry.index.count > 290000);
});

test("journal articles have content in each selectable language", async () => {
  for (const article of await readJournal("")) {
    for (const lang of menuLanguages)
      assert.ok(article[lang].title && article[lang].body.length > 1);
  }
});

const fields = {
  id: "beeafcc3-36cd-4369-b904-48a4529e2d03",
  name: "Test visitor",
  email: "visitor@example.net",
  website: "",
  consent: "yes",
  message: "A sample request for the local test.",
};
const env = {
  RESEND_API_KEY: "synthetic",
  INQUIRY_FROM: "contact@example.net",
  CONTACT_LIMIT: { limit: async () => ({ success: true }) },
};
const request = (data = fields, origin = "https://arven.example") =>
  new Request("https://arven.example/api/contact", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
const neverSend = () => {
  assert.fail("Unexpected provider request");
};

test("email has a fixed recipient and success follows provider acceptance", async () => {
  const response = await handleContact(
    request({ ...fields, to: "other@example.net" }),
    env,
    async (url, input) => {
      assert.equal(url, "https://api.resend.com/emails");
      assert.equal(input.headers["Idempotency-Key"], "contact/" + fields.id);
      const email = JSON.parse(input.body);
      assert.deepEqual(email.to, ["chernomyrdinjj@gmail.com"]);
      assert.equal(email.reply_to, fields.email);
      assert.match(email.text, /sample request/);
      return Response.json({ id: "test-id" });
    },
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "success");
});

test("blocked, invalid and unavailable sends are not reported as successes", async () => {
  assert.equal(
    (
      await handleContact(
        request(fields, "https://other.example"),
        env,
        neverSend,
      )
    ).status,
    403,
  );
  assert.equal(
    (await handleContact(request({ ...fields, consent: "" }), env, neverSend))
      .status,
    400,
  );
  assert.equal((await handleContact(request(), {}, neverSend)).status, 503);
  assert.equal(
    (
      await handleContact(
        request(),
        {
          ...env,
          CONTACT_LIMIT: { limit: async () => ({ success: false }) },
        },
        neverSend,
      )
    ).status,
    429,
  );
  assert.equal(
    (
      await handleContact(request(), env, async () =>
        Response.json({}, { status: 422 }),
      )
    ).status,
    502,
  );
});

test("the red trail fills and reverses with successive stages", async () => {
  const { buildTrail, revealTrail } = await import("../src/lib/trail.ts");
  const bytes = await readFile("public/assets/cervin.bin");
  const geometry = buildTerrain(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    2,
  );
  const { legs, stops } = buildTrail(geometry);
  const count = (index) => legs[index].completed.drawRange.count;
  assert.equal(legs.length + 1, route.length);
  assert.ok(stops.at(-1).y > 1.47);

  revealTrail(legs, 1.5);
  assert.equal(count(0), legs[0].completed.index.count);
  assert.equal(count(1), legs[1].completed.index.count / 2);
  assert.equal(count(2), 0);

  revealTrail(legs, 3);
  assert.equal(count(2), legs[2].completed.index.count);
  revealTrail(legs, 0);
  assert.deepEqual(
    legs.map((_, i) => count(i)),
    [0, 0, 0],
  );
});

test("inbox stays fixed when the Resend test sender is selected", async () => {
  const response = await handleContact(
    request(),
    { ...env, INQUIRY_FROM: "" },
    async (_, input) => {
      const email = JSON.parse(input.body);
      assert.match(email.from, /<onboarding@resend.dev>$/);
      assert.deepEqual(email.to, ["chernomyrdinjj@gmail.com"]);
      return Response.json({ id: "preview-id" });
    },
  );
  assert.equal(response.status, 200);
});
