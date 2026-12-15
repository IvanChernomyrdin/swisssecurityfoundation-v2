import test from "node:test";
import { ledgerReader } from "../src/workspace/ledger-reader.ts";
import assert from "node:assert/strict";
import {
  normalizeAmount,
  repeatDraft,
  quotePair,
  filterActivity,
  fraction,
  emptyFunds,
  initial,
  catalogue,
  tradeDefaults,
  validPage,
  pages,
} from "../src/workspace/model.ts";
import { languages, translator } from "../src/lib/content.ts";

test("all pages are addressable and sample prices are marked", () => {
  assert.equal(new Set(pages).size, 17);
  assert.ok(pages.every(validPage));
  assert.ok(!validPage("missing"));
  assert.ok(
    catalogue({}).every((q) => q.source === "sample" || q.symbol === "USD"),
  );
});
test("no startup money or order history in local preferences", () => {
  assert.deepEqual(emptyFunds, { total: 0, available: 0, reserved: 0 });
  assert.equal("orders" in initial(), false);
  assert.equal("balances" in initial(), false);
});
test("input allows decimal comma and eight fractional digits", () => {
  assert.equal(normalizeAmount(" 3,50 "), "3.50");
  assert.equal(normalizeAmount("0.00000001"), "0.00000001");
  for (const s of [
    "0",
    "-0.1",
    "1,0.3",
    "1e3",
    "1.123456789",
    "100000001",
    "NaN",
    "",
  ]) {
    assert.equal(normalizeAmount(s), "");
  }
});
test("preset buttons never round above the selected share", () => {
  assert.equal(fraction(0.00000003, 50), "0.00000001");
  assert.equal(fraction(0.00000001, 100), "0.00000001");
  assert.equal(fraction(1000, 25), "250.00000000");
});
test("settlement and funding prompts in every language", () => {
  for (const lang of Object.keys(languages)) {
    const t = translator(lang);
    for (const key of [
      "buy",
      "sell",
      "actions",
      "buyHint",
      "sellHint",
      "swapHint",
      "pending",
      "completed",
      "cancelled",
      "insufficient",
      "processingText",
      "emptyWallet",
      "noMoney",
      "after",
      "ledgerError",
      "noPrice",
    ])
      assert.ok(t(key)?.length);
  }
  assert.equal(translator("en")("completed"), "Completed");
});

test("links preserve selected currency and prefer spendable assets", () => {
  const funds = [
    { symbol: "USD", available: 0 },
    { symbol: "CHF", available: 350 },
    { symbol: "ETH", available: 2 },
  ];
  assert.deepEqual(tradeDefaults("buy", "SOL", funds), {
    from: "CHF",
    to: "SOL",
  });
  assert.deepEqual(tradeDefaults("buy", "EUR", funds), {
    from: "EUR",
    to: "BTC",
  });
  assert.deepEqual(tradeDefaults("sell", "BTC", funds), {
    from: "BTC",
    to: "USD",
  });
  assert.deepEqual(tradeDefaults("sell", "CHF", funds), {
    from: "ETH",
    to: "CHF",
  });
  assert.deepEqual(tradeDefaults("swap", "BTC", funds), {
    from: "BTC",
    to: "ETH",
  });
  assert.deepEqual(tradeDefaults("swap", undefined, funds), {
    from: "ETH",
    to: "BTC",
  });
  assert.equal(tradeDefaults("withdraw", "SOL", funds).from, "SOL");
  assert.deepEqual(tradeDefaults("buy", undefined, []), {
    from: "USD",
    to: "BTC",
  });
});

test("slow wallet reads survive polling and recover after errors", async () => {
  const requests = [];
  const results = [];
  const reader = ledgerReader(
    () => new Promise((resolve, reject) => requests.push({ resolve, reject })),
    (data) => results.push(data),
    () => results.push("error"),
  );
  const first = reader.sync();
  await reader.sync();
  assert.equal(requests.length, 1);
  requests[0].resolve("completed");
  await first;
  const second = reader.sync();
  requests[1].reject(new Error("timeout"));
  await second;
  const retry = reader.sync();
  requests[2].resolve("updated");
  await retry;
  assert.deepEqual(results, ["completed", "error", "updated"]);
});

test("a read started before a write cannot overwrite newer balances", async () => {
  const requests = [];
  const results = [];
  const reader = ledgerReader(
    () => new Promise((resolve) => requests.push(resolve)),
    (data) => results.push(data),
    () => assert.fail(),
  );
  const stale = reader.sync();
  reader.invalidate();
  const fresh = reader.sync();
  requests[0]("pending");
  await stale;
  await reader.sync();
  assert.equal(requests.length, 2);
  requests[1]("cancelled");
  await fresh;
  assert.deepEqual(results, ["cancelled"]);
});

test("repeat uses editable fields only and skips pending or unrelated orders", () => {
  const order = {
    id: "original",
    type: "swap",
    status: "completed",
    asset: "ETH",
    amount: 0.00000001,
    to: "BTC",
    fee: 0,
    receive: 1,
  };
  assert.deepEqual(repeatDraft([order], order.id, "swap"), {
    from: "ETH",
    to: "BTC",
    amount: "0.00000001",
  });
  assert.equal(repeatDraft([order], order.id, "sell"), undefined);
  assert.equal(repeatDraft([], order.id, "swap"), undefined);
  order.status = "pending";
  assert.equal(repeatDraft([order], order.id, "swap"), undefined);
  const deposit = {
    ...order,
    type: "deposit",
    asset: "USD",
    to: null,
    status: "cancelled",
    amount: 1000,
  };
  assert.equal(repeatDraft([deposit], deposit.id, "deposit").amount, "1000");
});

test("activity combines local calendar dates, references, type and status", () => {
  const orders = [
    "2026-03-28T23:59:59",
    "2026-03-29T00:00:00",
    "2026-03-29T23:59:59.999",
    "2026-03-30T00:00:00",
  ].map((time, i) => ({
    id: "abc" + i,
    type: "buy",
    asset: "USD",
    to: "BTC",
    status: "completed",
    time: new Date(time).getTime(),
  }));
  const filters = {
    from: "2026-03-29",
    until: "2026-03-29",
    type: "buy",
    status: "completed",
    query: "btc",
  };
  const select = (override) =>
    filterActivity(orders, { ...filters, ...override }, translator("en"));
  assert.deepEqual(select({}), orders.slice(1, 3));
  assert.deepEqual(select({ query: " #ABC2 " }), [orders[2]]);
  assert.deepEqual(select({ type: "sell" }), []);
  assert.deepEqual(select({ status: "pending" }), []);
  assert.deepEqual(select({ from: "", until: "" }), orders);
});

test("recalculating a quote never substitutes a different currency", () => {
  const sources = [{ symbol: "USD" }, { symbol: "CHF" }];
  const targets = [{ symbol: "BTC" }, { symbol: "ETH" }];
  assert.deepEqual(quotePair("CHF", "ETH", sources, targets), {
    asset: "CHF",
    target: "ETH",
  });
  assert.equal(quotePair("CHF", "ETH", sources.slice(0, 1), targets), undefined);
  assert.equal(quotePair("CHF", "ETH", sources, targets.slice(0, 1)), undefined);
  assert.equal(quotePair("CHF", "ETH", sources, []), undefined);
  assert.deepEqual(quotePair("CHF", "", sources, []), {
    asset: "CHF",
    target: "",
  });
});
