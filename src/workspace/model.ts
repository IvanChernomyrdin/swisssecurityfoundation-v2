export const methods = [
  "deposit",
  "buy",
  "sell",
  "swap",
  "withdraw",
  "p2p",
  "c2b",
] as const;
export const pages = [
  "dashboard",
  "wallet",
  "transactions",
  ...methods,
  "market",
  "cases",
  "documents",
  "verification",
  "accounts",
  "profile",
  "security",
] as const;
export type Page = (typeof pages)[number];
export type Method = (typeof methods)[number];
export function validPage(value: string): value is Page {
  return pages.some((k) => k === value);
}
export const fiat = (s: string) => ["USD", "CHF", "EUR"].includes(s);
export function tradeDefaults(
  type: Method,
  symbol: string | undefined,
  held: { symbol: string; available: number }[],
) {
  const funded = held.filter((item) => item.available > 0);
  const cash =
    symbol && fiat(symbol)
      ? symbol
      : (funded.find((item) => fiat(item.symbol))?.symbol ?? "USD");
  const coin =
    symbol && !fiat(symbol)
      ? symbol
      : (funded.find((item) => !fiat(item.symbol))?.symbol ?? "BTC");
  if (type === "buy")
    return { from: cash, to: symbol && !fiat(symbol) ? symbol : "BTC" };
  if (type === "sell")
    return { from: coin, to: symbol && fiat(symbol) ? symbol : "USD" };
  if (type === "swap")
    return { from: coin, to: coin === "BTC" ? "ETH" : "BTC" };
  const from =
    symbol ?? (type === "deposit" ? "USD" : (funded[0]?.symbol ?? "USD"));
  return { from, to: fiat(from) ? "BTC" : "USD" };
}
export interface Quote {
  symbol: string;
  name: string;
  price: number;
  change: number | null;
  history: number[];
  source: string;
  updated: string;
}
export type Feed = Partial<
  Record<"crypto" | "fiat", { fetched: string; quotes: Quote[] }>
>;
const fixtures: [string, string, number, number][] = [
  ["BTC", "Bitcoin", 48000, 1.82],
  ["ETH", "Ethereum", 1600, -0.96],
  ["SOL", "Solana", 62, 3.8],
  ["USDT", "Tether", 1, 0.02],
  ["USDC", "USD Coin", 1, -0.01],
  ["XRP", "XRP", 0.8, 0.46],
  ["BNB", "BNB", 440, -0.5],
  ["ADA", "Cardano", 0.14, 1.32],
  ["DOGE", "Dogecoin", 0.05, -1.62],
  ["LTC", "Litecoin", 40, 2.1],
  ["EUR", "Euro", 1.08, 0],
  ["CHF", "Swiss franc", 1.16, 0],
];
export const samples: Quote[] = fixtures.map(
  ([symbol, name, price, change], i) => ({
    symbol,
    name,
    price,
    change: fiat(symbol) ? null : change,
    updated: "",
    source: "sample",
    history: fiat(symbol)
      ? []
      : Array.from(
          { length: 168 },
          (_, x) =>
            price *
            (1 +
              0.024 * Math.sin(i + x / 8) +
              0.01 * Math.cos(x / 2) +
              0.004 * Math.sin(13 * x)),
        ),
  }),
);
const usd: Quote = {
  symbol: "USD",
  name: "US Dollar",
  price: 1,
  change: null,
  history: [],
  source: "USD",
  updated: "",
};
export function catalogue(feed: Feed) {
  const coins = feed.crypto?.quotes.length
    ? feed.crypto.quotes
    : samples.filter((q) => !fiat(q.symbol));
  const currencies = feed.fiat?.quotes.length
    ? feed.fiat.quotes
    : samples.filter((q) => fiat(q.symbol));
  return [...coins, usd, ...currencies];
}
export type Order = {
  id: string;
  source: string;
  time: number;
  type: Method;
  asset: string;
  amount: number;
  to?: string;
  receive?: number;
  fee: number;
  status: "pending" | "completed" | "cancelled";
};
export type Account = {
  name: string;
  hidden: boolean;
  watch: string[];
  cases: {
    id: string;
    title: string;
    notes: string[];
    closed: boolean;
    time: number;
  }[];
  files: { id: string; name: string; size: number; time: number }[];
};
export function initial(): Account {
  return {
    name: "",
    hidden: false,
    watch: ["BTC", "ETH", "SOL"],
    cases: [],
    files: [],
  };
}
export type Funds = { total: number; available: number; reserved: number };
export type Ledger = {
  owner: string;
  orders: Order[];
  balances: Record<string, Funds>;
};
export type Offer = Omit<Order, "time" | "status"> & { ttl: number };
export const emptyFunds: Funds = { total: 0, available: 0, reserved: 0 };
export function normalizeAmount(input: string) {
  const raw = input.trim().replace(",", ".");
  if (
    !/^\d{1,9}(\.\d{1,8})?$/.test(raw) ||
    Number(raw) <= 0 ||
    Number(raw) > 100000000
  )
    return "";
  return raw;
}
export function fraction(available: number, percent: number) {
  const units =
    (BigInt(available.toFixed(8).replace(".", "")) * BigInt(percent)) / 100n;
  return (
    (units / 100000000n).toString() +
    "." +
    (units % 100000000n).toString().padStart(8, "0")
  );
}

// A repeat only supplies editable fields. Prices and fees come from a new quote.
export function repeatDraft(orders: Order[], id: string, type: Method) {
  const prior = orders.find((o) => o.id === id && o.type === type);
  if (!prior || prior.status === "pending") return;
  return {
    from: prior.asset,
    to: prior.to || (fiat(prior.asset) ? "BTC" : "USD"),
    amount: prior.amount.toFixed(8).replace(/\.?0+$/, ""),
  };
}

export function quotePair(
  from: string,
  target: string,
  sources: { symbol: string }[],
  targets: { symbol: string }[],
) {
  if (!sources.some((q) => q.symbol === from)) return;
  if (target && !targets.some((q) => q.symbol === target)) return;
  return { asset: from, target };
}

export function filterActivity(
  orders: Order[],
  filters: {
    query: string;
    type: string;
    status: string;
    from: string;
    until: string;
  },
  label: (type: Method) => string,
) {
  const term = filters.query.trim().replace(/^#/, "").toLowerCase();
  const start = filters.from
    ? new Date(filters.from + "T00:00:00").getTime()
    : -Infinity;
  // Advance by a calendar day so local daylight saving changes are respected.
  const end = new Date(filters.until + "T00:00:00");
  const limit = filters.until ? end.setDate(end.getDate() + 1) : Infinity;
  return orders.filter(
    (o) =>
      (!filters.type || o.type === filters.type) &&
      (!filters.status || o.status === filters.status) &&
      o.time >= start &&
      o.time < limit &&
      (!term ||
        [o.id, o.asset, o.to, label(o.type)]
          .join(" ")
          .toLowerCase()
          .includes(term)),
  );
}
