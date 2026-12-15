import { useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ShoppingCart,
  Banknote,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  Eye,
  EyeOff,
  Search,
  Star,
  ArrowUpRight,
} from "lucide-react";
import { useData } from "./state";
import { fiat, type Quote } from "./model";
import { Activity } from "./Workflow";

const colors = [
  "#d43347",
  "#567eb9",
  "#239783",
  "#e6a054",
  "#9672be",
  "#8490a2",
];
const badge: Record<string, string> = {
  BTC: "₿",
  ETH: "Ξ",
  USD: "$",
  EUR: "€",
  SOL: "≋",
  USDT: "₮",
};
const palette: Record<string, string> = {
  BTC: "#ee931e",
  ETH: "#647ee6",
  USD: "#308265",
  SOL: "#514987",
  USDT: "#22886c",
  USDC: "#2775ca",
  EUR: "#4e6a96",
};
export function Coin({ q }: { q: Quote }) {
  return (
    <span className="wd-coin">
      <i style={{ background: palette[q.symbol] || "#465372" }}>
        {badge[q.symbol] || q.symbol[0]}
      </i>
      <span>
        {q.symbol}
        <small>{q.name}</small>
      </span>
    </span>
  );
}
function Change({ n }: { n: number | null }) {
  const { format } = useData();
  return n === null ? (
    <span>—</span>
  ) : (
    <span className={n < 0 ? "wd-down" : "wd-up"}>
      {n > 0 ? "+" : ""}
      {format(n, 2)}%
    </span>
  );
}
function Chart({ q, pick }: { q: Quote; pick: (v: string) => void }) {
  const { quotes, t, usd, format } = useData();
  const [week, range] = useState(true);
  const [cursor, at] = useState<number>();
  const id = useId();
  const values = q.history.slice(week ? -168 : -24);
  const high = Math.max(...values),
    low = Math.min(...values);
  const x = (i: number) => 10 + (i * 580) / Math.max(values.length - 1, 1);
  const y = (n: number) => 173 - (150 * (n - low)) / (high - low || 1);
  const path = values
    .map((v, i) => (i ? "L" : "M") + x(i) + " " + y(v))
    .join(" ");
  const active = Math.min(cursor ?? values.length - 1, values.length - 1);
  return (
    <section className="wd-card wd-chart">
      <div className="wd-row">
        <select
          aria-label={t("asset")}
          value={q.symbol}
          onChange={(e) => pick(e.target.value)}
        >
          {quotes.map((a) => (
            <option key={a.symbol} value={a.symbol}>
              {a.symbol} / USD
            </option>
          ))}
        </select>
        <div className="wd-tabs">
          <button aria-pressed={!week} onClick={() => range(false)}>
            {t("periodDay")}
          </button>
          <button aria-pressed={week} onClick={() => range(true)}>
            {t("periodWeek")}
          </button>
        </div>
      </div>
      <div className="wd-quote">
        <strong>{usd(q.price)}</strong> <Change n={q.change} />{" "}
        <small>{t("periodDay")}</small>
      </div>
      {values.length > 1 ? (
        <>
          <div
            className="wd-plot"
            onPointerLeave={() => at(undefined)}
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              at(
                Math.max(
                  0,
                  Math.round(
                    ((e.clientX - r.left) / r.width) * (values.length - 1),
                  ),
                ),
              );
            }}
          >
            <svg
              viewBox="0 0 600 200"
              preserveAspectRatio="none"
              aria-label={q.symbol + " " + usd(low) + " – " + usd(high)}
              role="img"
            >
              <defs>
                <linearGradient id={id} x2="0" y2="1">
                  <stop stopColor="currentColor" stopOpacity=".24" />
                  <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[23, 73, 123, 173].map((n) => (
                <path
                  key={n}
                  d={"M0 " + n + "h600"}
                  stroke="var(--line)"
                  strokeDasharray="4 5"
                />
              ))}
              <path d={path + "L590 198H10Z"} fill={"url(#" + id + ")"} />
              <path
                d={path}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={"M" + x(active) + " 0v200"}
                stroke="currentColor"
                opacity=".42"
              />
              <circle
                cx={x(active)}
                cy={y(values[active])}
                r="5"
                fill="currentColor"
                stroke="var(--bg)"
                strokeWidth="2"
              />
            </svg>
            {cursor !== undefined && (
              <output
                style={{
                  left: Math.min(80, Math.max(20, x(active) / 6)) + "%",
                }}
              >
                {usd(values[active])}
              </output>
            )}
          </div>
          <div className="wd-row wd-small">
            <span>↓ {usd(low)}</span>
            <span>{q.source === "sample" ? t("offline") : q.source}</span>
            <span>↑ {usd(high)}</span>
          </div>
        </>
      ) : (
        <p className="wd-empty">
          {t("noHistory")} · {format(q.price)}
        </p>
      )}
      <TradeLinks symbol={q.symbol} market />
    </section>
  );
}
export function Overview() {
  const {
    missing,
    total,
    locked,
    account,
    patch,
    t,
    money,
    format,
    held,
    quotes,
    usd,
  } = useData();
  const [symbol, pick] = useState("BTC");
  const parts = held
    .slice(0, 5)
    .map((q) => ({ s: q.symbol, v: q.total * q.price }));
  if (held.length > 5)
    parts.push({
      s: t("others"),
      v: held.slice(5).reduce((a, q) => a + q.total * q.price, 0),
    });
  let offset = 0;
  const stops = parts.map(({ v }, i) => {
    const a = offset;
    offset += (100 * v) / total;
    return colors[i] + " " + a + "% " + offset + "%";
  });
  return (
    <div className="wd-grid">
      <section className="wd-balance">
        <div>
          {t("totalValue")}{" "}
          <button
            onClick={() => patch({ hidden: !account.hidden })}
            aria-label={t("visibility")}
          >
            {account.hidden ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <strong>{missing.length ? "—" : money(total)}</strong>
        <div className="wd-funds">
          <div>
            {t("available")}
            <b>{missing.length ? "—" : money(total - locked)}</b>
          </div>
          <div>
            {t("locked")}
            <b>{missing.length ? "—" : money(locked)}</b>
          </div>
        </div>
        <div className="wd-actions">
          {(["deposit", "buy", "sell", "swap", "withdraw"] as const).map(
            (page, i) => {
              const Icon = [
                ArrowDownToLine,
                ShoppingCart,
                Banknote,
                ArrowLeftRight,
                ArrowUpFromLine,
              ][i];
              return (
                <Link key={page} to="/app/$page" params={{ page }}>
                  <Icon size={16} />
                  {t(page)}
                </Link>
              );
            },
          )}
        </div>
      </section>
      <section className="wd-card">
        <div className="wd-row">
          <h2>{t("distribution")}</h2>
          <Link
            to="/app/$page"
            params={{ page: "wallet" }}
            aria-label={t("wallet")}
          >
            <ArrowUpRight size={20} />
          </Link>
        </div>
        <div className="wd-split">
          <div
            className="wd-ring"
            aria-hidden="true"
            style={{
              background:
                !account.hidden && stops.length
                  ? "conic-gradient(" + stops.join(",") + ")"
                  : "var(--line)",
            }}
          >
            <b>
              {held.length}
              <small>{t("wallet")}</small>
            </b>
          </div>
          <div>
            {!parts.length && !missing.length && (
              <div className="wd-start">
                <b>{t("emptyWallet")}</b>
                <Link to="/app/$page" params={{ page: "deposit" }}>
                  {t("deposit")} →
                </Link>
              </div>
            )}
            {parts.map(({ s, v }, i) => (
              <div className="wd-row" key={s}>
                <i style={{ background: colors[i] }} />
                {s}
                <b>
                  {account.hidden ? "••" : format((100 * v) / total, 1) + "%"}
                </b>
              </div>
            ))}
          </div>
        </div>
      </section>
      <Chart
        q={quotes.find((q) => q.symbol === symbol) ?? quotes[0]}
        pick={pick}
      />
      <section className="wd-card">
        <div className="wd-row">
          <h2>{t("favorites")}</h2>
          <Link to="/app/$page" params={{ page: "market" }}>
            {t("seeAll")} ↗
          </Link>
        </div>
        {!account.watch.length && <p className="wd-empty">{t("empty")}</p>}
        {quotes
          .filter((q) => account.watch.includes(q.symbol))
          .slice(0, 5)
          .map((q) => (
            <button
              key={q.symbol}
              className="wd-watch wd-row"
              onClick={() => pick(q.symbol)}
            >
              <Coin q={q} />
              <span>
                {usd(q.price)}
                <small>
                  <Change n={q.change} />
                </small>
              </span>
            </button>
          ))}
      </section>
      <div className="wd-wide">
        <Activity recent />
      </div>
    </div>
  );
}
function TradeLinks({ symbol, market }: { symbol: string; market: boolean }) {
  const { t } = useData();
  return (
    <div className="wd-trade-actions">
      {(["buy", "sell", "swap", "withdraw"] as const).map((page) => {
        if (
          (market && (page === "swap" || page === "withdraw")) ||
          (page === "swap" && fiat(symbol))
        )
          return null;
        return (
          <Link
            key={page}
            className={
              page === "buy" ? "wd-up" : page === "sell" ? "wd-down" : ""
            }
            to="/app/$page"
            params={{ page }}
            search={{ asset: symbol }}
            aria-label={t(page) + " " + symbol}
          >
            {t(page)}
          </Link>
        );
      })}
    </div>
  );
}
export function Directory({ market }: { market: boolean }) {
  const {
    missing,
    quotes,
    held,
    account,
    funds,
    patch,
    watch,
    t,
    money,
    usd,
    format,
    date,
    show,
    total,
    locked,
  } = useData();
  const [selected, pick] = useState("BTC");
  const [search, find] = useState("");
  const [filter, choose] = useState("allAssets");
  const [zero, hide] = useState(false);
  const [sort, order] = useState("default");
  const filtered = quotes
    .map((q) => ({ ...q, ...funds(q.symbol) }))
    .filter(
      (q) =>
        (filter === "allAssets" ||
          (filter === "favorites"
            ? account.watch.includes(q.symbol)
            : fiat(q.symbol) === (filter === "fiat"))) &&
        (!zero || q.total > 0) &&
        (q.symbol + " " + q.name)
          .toLowerCase()
          .includes(search.toLowerCase().trim()),
    )
    .sort((a, b) =>
      sort === "price"
        ? b.price - a.price
        : sort === "asset"
          ? a.symbol.localeCompare(b.symbol)
          : sort === "periodDay"
            ? (b.change ?? -999) - (a.change ?? -999)
            : market
              ? 0
              : b.total * b.price - a.total * a.price,
    );
  return (
    <div className="wd-stack">
      {market ? (
        <Chart
          q={quotes.find((q) => q.symbol === selected) ?? quotes[0]}
          pick={pick}
        />
      ) : (
        <div className="wd-metrics">
          {(["totalValue", "available", "locked"] as const).map((key, i) => (
            <div className="wd-card" key={key}>
              {t(key)}
              <strong>
                {missing.length
                  ? "—"
                  : money([total, total - locked, locked][i])}
              </strong>
            </div>
          ))}
        </div>
      )}
      <section className="wd-card">
        <div className="wd-controls">
          <div className="wd-tabs">
            {(["allAssets", "coins", "fiat", "favorites"] as const).map((k) => (
              <button
                key={k}
                aria-pressed={filter === k}
                onClick={() => choose(k)}
              >
                {t(k)}
              </button>
            ))}
          </div>
          <label className="wd-search">
            <Search size={16} />
            <input
              aria-label={t("find")}
              type="search"
              placeholder={t("find")}
              value={search}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          {!market && (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={zero}
                  onChange={() => hide(!zero)}
                />{" "}
                {t("zero")}
              </label>
              <button
                aria-label={t("visibility")}
                onClick={() => patch({ hidden: !account.hidden })}
              >
                {account.hidden ? <EyeOff /> : <Eye />}
              </button>
            </>
          )}
        </div>
        <div className="wd-table wd-directory">
          <table>
            <thead>
              <tr>
                <th>★</th>
                <th>
                  <button onClick={() => order("asset")}>{t("asset")} ↕</button>
                </th>
                {!market && (
                  <>
                    <th>{t("quantity")}</th>
                    <th>{t("available")}</th>
                    <th>{t("locked")}</th>
                  </>
                )}
                <th>
                  <button onClick={() => order("price")}>{t("price")} ↓</button>
                </th>
                <th>
                  <button onClick={() => order("periodDay")}>
                    {t("periodDay")} ↓
                  </button>
                </th>
                {market ? (
                  <>
                    <th>{t("sourceLabel")}</th>
                    <th>{t("updated")}</th>
                  </>
                ) : (
                  <th>
                    <button onClick={() => order("default")}>
                      {t("value")} ↓
                    </button>
                  </th>
                )}
                <th>{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((q) => (
                <tr key={q.symbol}>
                  <td>
                    <button
                      className="wd-star"
                      aria-label={t("favorites") + " " + q.symbol}
                      aria-pressed={account.watch.includes(q.symbol)}
                      onClick={() => watch(q.symbol)}
                    >
                      <Star size={16} />
                    </button>
                  </td>
                  <td>
                    {market ? (
                      <button
                        onClick={() => {
                          pick(q.symbol);
                          window.scrollTo(0, 0);
                        }}
                      >
                        <Coin q={q} />
                      </button>
                    ) : (
                      <Coin q={q} />
                    )}
                  </td>
                  {!market &&
                    [q.total, q.available, q.reserved].map((n, i) => (
                      <td
                        key={i}
                        data-label={t(
                          (["quantity", "available", "locked"] as const)[i],
                        )}
                      >
                        {show(format(n))}
                      </td>
                    ))}
                  <td data-label={t("price")}>{usd(q.price)}</td>
                  <td data-label={t("periodDay")}>
                    <Change n={q.change} />
                  </td>
                  {market ? (
                    <>
                      <td data-label={t("sourceLabel")}>
                        {q.source === "sample" ? t("offline") : q.source}
                      </td>
                      <td data-label={t("updated")}>
                        {q.updated ? date(q.updated) : "—"}
                      </td>
                    </>
                  ) : (
                    <td data-label={t("value")}>{money(q.price * q.total)}</td>
                  )}
                  <td>
                    <TradeLinks symbol={q.symbol} market={market} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && <p className="wd-empty">{t("noEntries")}</p>}
        <p className="wd-small">
          {filtered.length} / {quotes.length} · {t("wallet")} {held.length}
        </p>
      </section>
    </div>
  );
}
