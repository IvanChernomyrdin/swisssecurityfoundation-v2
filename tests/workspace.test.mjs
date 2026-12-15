import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeAmount,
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
