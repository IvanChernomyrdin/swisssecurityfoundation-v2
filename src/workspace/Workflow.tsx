import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  CircleX,
  Download,
  History,
  Search,
} from "lucide-react";
import { useData } from "./state";
import {
  fiat,
  tradeDefaults,
  repeatDraft,
  quotePair,
  filterActivity,
  methods,
  normalizeAmount,
  fraction,
  type Method,
  type Order,
  type Offer,
} from "./model";

function csv(rows: Order[]) {
  const text = [
    [
      "training_reference",
      "time_utc",
      "type",
      "amount",
      "asset",
      "fee",
      "received",
      "target",
      "status",
    ],
    ...rows.map((o) => [
      o.id,
      new Date(o.time).toISOString(),
      o.type,
      o.amount,
      o.asset,
      o.fee,
      o.receive,
      o.to,
      o.status,
    ]),
  ]
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v ?? "")
              .replace(/^[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "arven-sandbox.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function Activity({
  recent = false,
  type,
}: {
  recent?: boolean;
  type?: Method;
}) {
  const {
    orders: all,
    transact,
    writing,
    t,
    date,
    format,
    show,
    problem,
  } = useData();
  const [reference, inspect] = useState("");
  const detail = all.find((o) => o.id === reference);
  const [query, find] = useState("");
  const [filter, choose] = useState("");
  const [status, change] = useState("");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const filtering = !!(query || filter || status || from || until);
  const orders = filterActivity(
    all,
    { query, type: type ?? filter, status, from, until },
    t,
  );
  const rows = recent ? orders.slice(0, 4) : orders;
  return (
    <section className="wd-card">
      <div className="wd-row">
        <h2>{t(recent ? "recent" : "history")}</h2>
        {recent ? (
          <Link to="/app/$page" params={{ page: "transactions" }}>
            {t("seeAll")} ↗
          </Link>
        ) : (
          <button
            className="wd-secondary"
            disabled={!rows.length}
            onClick={() => csv(rows)}
          >
            <Download size={15} />
            {t("download")} · {rows.length}
          </button>
        )}
      </div>
      {!type && !recent && (
        <div className="wd-controls">
          <label className="wd-search">
            <Search size={16} />
            <input
              aria-label={t("find")}
              type="search"
              value={query}
              onChange={(e) => find(e.target.value)}
              placeholder={t("find")}
            />
          </label>
          <select
            aria-label={t("actionType")}
            value={filter}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">{t("actionType")}</option>
            {methods.map((k) => (
              <option key={k} value={k}>
                {t(k)}
              </option>
            ))}
          </select>
          <select
            aria-label={t("statusLabel")}
            value={status}
            onChange={(e) => change(e.target.value)}
          >
            <option value="">{t("statusLabel")}</option>
            {(["pending", "completed", "cancelled"] as const).map((k) => (
              <option key={k} value={k}>
                {t(k)}
              </option>
            ))}
          </select>
          <label className="wd-date">
            {t("dateFrom")}
            <input
              type="date"
              value={from}
              max={until || undefined}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label className="wd-date">
            {t("dateUntil")}
            <input
              type="date"
              value={until}
              min={from || undefined}
              onChange={(e) => setUntil(e.target.value)}
            />
          </label>
          {filtering && (
            <button
              className="wd-secondary"
              onClick={() => {
                find("");
                choose("");
                change("");
                setFrom("");
                setUntil("");
              }}
            >
              {t("reset")}
            </button>
          )}
        </div>
      )}
      {problem && !type && <p role="alert">{t(problem)}</p>}
      {!rows.length ? (
        <div className="wd-empty">
          <History size={22} />
          {t(filtering ? "noEntries" : "empty")}
          {!all.length && !type && (
            <Link to="/app/$page" params={{ page: "deposit" }}>
              {t("deposit")} →
            </Link>
          )}
        </div>
      ) : (
        <div className="wd-table wd-activity">
          <table>
            <thead>
              <tr>
                {(
                  [
                    "reference",
                    "actionType",
                    "quantity",
                    "fee",
                    "statusLabel",
                    "dateLabel",
                  ] as const
                ).map((k) => (
                  <th key={k}>{t(k)}</th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td>
                    <button
                      className="wd-ref"
                      aria-label={t("details") + " " + o.id}
                      onClick={() => inspect(o.id)}
                    >
                      #{o.id.slice(0, 8).toUpperCase()} ↗
                    </button>
                  </td>
                  <td>{t(o.type)}</td>
                  <td>
                    {show(format(o.amount))} {o.asset}
                    {o.to && " → " + show(format(o.receive!)) + " " + o.to}
                  </td>
                  <td data-fee={t("fee")}>
                    {show(format(o.fee))} {o.asset}
                  </td>
                  <td>
                    <span className={"wd-status " + o.status}>
                      {t(o.status)}
                    </span>
                  </td>
                  <td>{date(o.time)}</td>
                  <td>
                    {o.status === "pending" && (
                      <div className="wd-buttons">
                        <button
                          disabled={writing}
                          onClick={() => void transact("cancel", o.id)}
                        >
                          {t("cancel")}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Dialog
        open={!!detail}
        onOpenChange={(open) => {
          if (!open) inspect("");
        }}
      >
        {detail && (
          <DialogContent
            className="wd-detail wd-drawer"
            closeLabel={t("close")}
          >
            <DialogTitle>{t(detail.type)}</DialogTitle>
            <DialogDescription>
              {t("demoMode")} · {t("demoHint")}
            </DialogDescription>
            <dl className="wd-dl">
              <div>
                <dt>{t("statusLabel")}</dt>
                <dd className={"wd-status " + detail.status}>
                  {t(detail.status)}
                </dd>
              </div>
              <div>
                <dt>{t("quantity")}</dt>
                <dd>
                  {show(format(detail.amount))} {detail.asset}
                </dd>
              </div>
              <div>
                <dt>{t("fee")}</dt>
                <dd>
                  {show(format(detail.fee))} {detail.asset}
                </dd>
              </div>
              {detail.to && (
                <div>
                  <dt>{t("receive")}</dt>
                  <dd>
                    {show(format(detail.receive!))} {detail.to}
                  </dd>
                </div>
              )}
              <div>
                <dt>{t("sourceLabel")}</dt>
                <dd>
                  {detail.source === "sandbox"
                    ? t("sandbox")
                    : detail.source.replace("sample", t("offline"))}
                </dd>
              </div>
              <div>
                <dt>{t("dateLabel")}</dt>
                <dd>{date(detail.time)}</dd>
              </div>
              <div>
                <dt>{t("reference")}</dt>
                <dd>{detail.id}</dd>
              </div>
            </dl>
            {!type && detail.status !== "pending" && (
              <Link
                className="wd-primary"
                to="/app/$page"
                params={{ page: detail.type }}
                search={{ repeat: detail.id }}
              >
                {t("repeatOrder")} <ArrowRight size={16} />
              </Link>
            )}
            {detail.status === "pending" && (
              <button
                className="wd-secondary"
                disabled={writing}
                onClick={() => void transact("cancel", detail.id)}
              >
                {t("cancel")}
              </button>
            )}
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}

export function Workflow({
  type,
  initialAsset,
  repeat,
}: {
  repeat?: string;
  type: Method;
  initialAsset?: string;
}) {
  const {
    t,
    quotes,
    missing,
    format,
    usd,
    show,
    held,
    orders,
    funds,
    transact,
    requestQuote,
    problem,
    setProblem,
    writing,
    ledgerError,
  } = useData();
  const swap = type === "swap",
    buy = type === "buy",
    sell = type === "sell";
  const conversion = swap || buy || sell;
  const deposit = type === "deposit",
    trade = conversion || type === "c2b" || type === "p2p";
  const [draft] = useState(() =>
    repeat ? repeatDraft(orders, repeat, type) : undefined,
  );
  const [defaults] = useState(
    () => draft ?? tradeDefaults(type, initialAsset, held),
  );
  const [bank, method] = useState(fiat(defaults.from));
  const [from, pay] = useState(defaults.from);
  const [to, get] = useState(defaults.to);
  const [amount, enter] = useState(draft?.amount ?? "");
  const [offer, quote] = useState<Offer>();
  const [seconds, remaining] = useState(60);
  const [receipt, issued] = useState<string>();
  // A refresh can recover a confirmed transaction if its POST response was lost.
  const reference = receipt ?? offer?.id;
  const order = reference ? orders.find((o) => o.id === reference) : undefined;
  useEffect(() => {
    if (offer && order) {
      issued(order.id);
      quote(undefined);
      setProblem(undefined);
    }
  }, [offer, order, setProblem]);
  const inventory =
    type === "withdraw"
      ? [
          ...quotes,
          ...missing.map((symbol) => ({
            symbol,
            name: t("noPrice"),
            price: 0,
          })),
        ]
      : quotes;
  const options = inventory
    .filter((q) => fiat(q.symbol) === bank)
    .sort((a, b) =>
      deposit
        ? 0
        : Number(funds(b.symbol).available > 0) -
          Number(funds(a.symbol).available > 0),
    );
  const selected = options.find((q) => q.symbol === from) ?? options[0];
  const targets = quotes.filter(
    (q) =>
      q.symbol !== selected.symbol &&
      (swap ? !fiat(q.symbol) : fiat(q.symbol) !== bank),
  );
  const dest = targets.find((q) => q.symbol === to) ?? targets[0];
  const pair = quotePair(from, trade ? to : "", options, targets);
  const asset = order?.asset ?? offer?.asset ?? from;
  const available = funds(asset).available;
  const stage = order ? 2 : offer ? 1 : 0;
  const details = order ?? offer;
  const rate = {
    deposit: 0,
    withdraw: 0,
    p2p: 0.004,
    c2b: 0.003,
    swap: 0.001,
    buy: 0.001,
    sell: 0.001,
  }[type];
  const n = Number(normalizeAmount(amount));
  const fee = details?.fee ?? Math.round(n * rate * 1e8) / 1e8;
  const estimate =
    details?.receive ??
    Math.trunc((((n - fee) * selected.price) / (dest?.price ?? 1)) * 1e8) / 1e8;
  const insufficient = !deposit && n > available;
  useEffect(() => {
    setProblem(undefined);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [type, initialAsset]);
  useEffect(() => {
    if (!offer) return;
    const until = Date.now() + offer.ttl * 1000;
    const id = setInterval(
      () => remaining(Math.max(0, Math.ceil((until - Date.now()) / 1000))),
      250,
    );
    return () => clearInterval(id);
  }, [offer]);
  function edit() {
    quote(undefined);
    issued(undefined);
    setProblem(undefined);
  }
  function start() {
    edit();
    enter("");
  }
  async function calculate() {
    if (!pair) {
      setProblem("noPrice");
      return;
    }
    const value = normalizeAmount(amount);
    if (!value) {
      setProblem("invalidAmount");
      return;
    }
    if (insufficient) {
      setProblem("insufficient");
      return;
    }
    const data = await requestQuote({
      kind: type,
      ...pair,
      amount: value,
    });
    if (data) {
      quote(data);
      remaining(data.ttl);
    }
  }
  async function submit() {
    if (!offer || writing) return;
    const data = await transact("confirm", offer.id);
    if (data) {
      issued(offer.id);
      quote(undefined);
    }
  }
  if (repeat && !draft) {
    return (
      <section className="wd-card">
        <p role="alert">{t("noEntries")}</p>
        <Link
          className="wd-fund-link"
          to="/app/$page"
          params={{ page: "transactions" }}
        >
          {t("history")} →
        </Link>
      </section>
    );
  }
  if (
    !details &&
    ((initialAsset && !inventory.some((q) => q.symbol === initialAsset)) ||
      (swap && initialAsset && fiat(initialAsset)) ||
      !pair)
  ) {
    return (
      <section className="wd-card">
        <p role="alert">{t("noPrice")}</p>
        <Link
          className="wd-fund-link"
          to="/app/$page"
          params={{ page: "market" }}
        >
          {t("market")} →
        </Link>
      </section>
    );
  }
  const venue =
    type === "p2p"
      ? "P2P · Peer 07"
      : type === "c2b"
        ? "C2B · Alpine Desk"
        : conversion
          ? "Arven · " + t(type)
          : fiat(asset)
            ? "Test Bank · 01"
            : "Test Wallet · 01";
  return (
    <div className="wd-stack">
      <div className="wd-grid">
        <section className="wd-card">
          <h2>{t(type)}</h2>
          <div className="wd-steps">
            {(["details", "reviewOrder", "confirm"] as const).map((k, i) => (
              <span key={k} data-current={stage >= i}>
                0{i + 1} {t(k)}
              </span>
            ))}
          </div>
          {order ? (
            <div
              className="wd-empty wd-receipt"
              data-phase={order.status}
              role="status"
            >
              {order.status === "completed" ? (
                <CheckCircle2 size={40} />
              ) : order.status === "pending" ? (
                <Clock3 size={40} />
              ) : (
                <CircleX size={40} />
              )}
              <span className={"wd-status " + order.status}>
                {t(order.status)}
              </span>
              <strong>
                {deposit ? "+" : "−"}
                {show(format(order.amount))} {order.asset}
                {order.to &&
                  " → " + show(format(order.receive!)) + " " + order.to}
              </strong>
              <small>
                {t("reference")} · #{order.id.slice(0, 8).toUpperCase()}
              </small>
              {order.status === "pending" ? (
                <>
                  <p>{t("processingText")}</p>
                  <button
                    className="wd-secondary"
                    disabled={writing}
                    onClick={() => void transact("cancel", order.id)}
                  >
                    {t("cancel")}
                  </button>
                </>
              ) : (
                <div className="wd-buttons">
                  <button className="wd-secondary" onClick={start}>
                    {t("another")}
                  </button>
                  {deposit &&
                    order.status === "completed" &&
                    fiat(order.asset) && (
                      <Link
                        className="wd-secondary"
                        to="/app/$page"
                        params={{ page: "buy" }}
                        search={{ asset: order.asset }}
                      >
                        {t("buy")} →
                      </Link>
                    )}
                  <Link
                    to="/app/$page"
                    params={{ page: "wallet" }}
                    className="wd-primary"
                  >
                    {t("wallet")} <ArrowRight size={16} />
                  </Link>
                </div>
              )}
            </div>
          ) : offer ? (
            <div className="wd-stack">
              <strong className="wd-offer">
                {format(offer.amount)} {offer.asset}
                {offer.to && " → " + format(offer.receive!) + " " + offer.to}
              </strong>
              <p>
                {t("fee")} · {format(offer.fee)} {offer.asset}
              </p>
              <p role="status">
                {seconds > 0 && problem !== "expired"
                  ? t("validFor") +
                    " · " +
                    String(Math.floor(seconds / 60)).padStart(2, "0") +
                    ":" +
                    String(seconds % 60).padStart(2, "0")
                  : t("expired")}
              </p>
              <p>{t("noMoney")}</p>
              <div className="wd-buttons">
                <button
                  className="wd-secondary"
                  disabled={writing}
                  onClick={edit}
                >
                  {t("edit")}
                </button>
                <button
                  className="wd-primary"
                  disabled={writing}
                  onClick={
                    seconds > 0 && problem !== "expired" ? submit : calculate
                  }
                >
                  {writing
                    ? "…"
                    : t(
                        seconds > 0 && problem !== "expired"
                          ? "confirm"
                          : "recalc",
                      )}
                </button>
              </div>
            </div>
          ) : (
            <form
              className="wd-form"
              onSubmit={(e) => {
                e.preventDefault();
                void calculate();
              }}
            >
              {(type === "p2p" || type === "c2b") && (
                <p>{t(type === "p2p" ? "p2pText" : "c2bText")}</p>
              )}
              {conversion && (
                <p>{t(buy ? "buyHint" : sell ? "sellHint" : "swapHint")}</p>
              )}
              {!conversion && (
                <div className="wd-tabs" role="group" aria-label={t("method")}>
                  {[true, false].map((flag) => (
                    <button
                      type="button"
                      disabled={writing}
                      key={String(flag)}
                      aria-pressed={bank === flag}
                      onClick={() => {
                        method(flag);
                        pay(
                          (!deposit &&
                            held.find(
                              (q) => fiat(q.symbol) === flag && q.available > 0,
                            )?.symbol) ||
                            (flag ? "USD" : "BTC"),
                        );
                        get(flag ? "BTC" : "USD");
                        start();
                      }}
                    >
                      {t(flag ? "bank" : "digital")}
                    </button>
                  ))}
                </div>
              )}
              <label>
                {t(trade ? "pay" : "asset")}
                <select
                  value={selected.symbol}
                  disabled={writing}
                  onChange={(e) => {
                    if (swap && e.target.value === dest.symbol)
                      get(selected.symbol);
                    pay(e.target.value);
                    start();
                  }}
                >
                  {options.map((q) => (
                    <option key={q.symbol} value={q.symbol}>
                      {q.symbol} · {q.name}
                      {!deposit
                        ? " · " + show(format(funds(q.symbol).available))
                        : ""}
                    </option>
                  ))}
                </select>
              </label>
              {trade && (
                <label>
                  {t("receive")}
                  <select
                    value={dest.symbol}
                    disabled={writing}
                    onChange={(e) => {
                      get(e.target.value);
                      setProblem(undefined);
                    }}
                  >
                    {targets.map((q) => (
                      <option key={q.symbol} value={q.symbol}>
                        {q.symbol} · {q.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {conversion && (
                <p className="wd-rate">
                  {buy
                    ? "1 " +
                      dest.symbol +
                      " ≈ " +
                      format(dest.price / selected.price) +
                      " " +
                      selected.symbol
                    : "1 " +
                      selected.symbol +
                      " ≈ " +
                      format(selected.price / dest.price) +
                      " " +
                      dest.symbol}
                </p>
              )}
              <label>
                {t("quantity")} · {selected.symbol}
                <input
                  inputMode="decimal"
                  maxLength={18}
                  placeholder="0.00"
                  value={amount}
                  required
                  disabled={writing}
                  onChange={(e) => {
                    enter(e.target.value);
                    setProblem(undefined);
                  }}
                />
              </label>
              <div className="wd-quick">
                {(deposit
                  ? fiat(asset)
                    ? [100, 500, 1000, 5000]
                    : [0.01, 0.1, 1, 10]
                  : [25, 50, 75, 100]
                ).map((x) => (
                  <button
                    key={x}
                    disabled={writing || (!deposit && !available)}
                    type="button"
                    onClick={() => {
                      enter(
                        deposit
                          ? String(x)
                          : fraction(available, x).replace(/\.?0+$/, ""),
                      );
                      setProblem(undefined);
                    }}
                  >
                    {deposit ? format(x) : x + "%"}
                  </button>
                ))}
              </div>
              {!deposit && !available && (
                <Link
                  className="wd-fund-link"
                  to="/app/$page"
                  params={{ page: sell || swap ? "buy" : "deposit" }}
                  search={{ asset }}
                >
                  {t(sell || swap ? "buy" : "deposit")} · {asset} →
                </Link>
              )}
              {conversion && n > 0 && !insufficient && estimate > 0 && (
                <output className="wd-inline-estimate">
                  {t("receive")} ≈ {show(format(estimate))} {dest.symbol}
                </output>
              )}
              {insufficient && !problem && (
                <p role="alert">{t("insufficient")}</p>
              )}
              <button
                className="wd-primary"
                type="submit"
                disabled={
                  writing ||
                  ledgerError ||
                  (!deposit && !available) ||
                  insufficient
                }
              >
                {writing ? "…" : t("reviewOrder")}
                <ArrowRight size={16} />
              </button>
            </form>
          )}
          {problem && (
            <p role="alert" className="wd-note">
              {t(problem)}
            </p>
          )}
        </section>
        <section className="wd-card">
          <h2>{t("details")}</h2>
          <dl className="wd-dl">
            <div>
              <dt>{t("available")}</dt>
              <dd>
                {show(format(available))} {asset}
              </dd>
            </div>
            {funds(asset).reserved > 0 && (
              <div>
                <dt>{t("locked")}</dt>
                <dd>
                  {show(format(funds(asset).reserved))} {asset}
                </dd>
              </div>
            )}
            {!conversion && (
              <div>
                <dt>
                  {t("price")} · {asset}
                </dt>
                <dd>
                  {selected.symbol === asset && selected.price
                    ? usd(selected.price)
                    : "—"}
                </dd>
              </div>
            )}
            <div>
              <dt>{t(deposit ? "sourceLabel" : "destination")}</dt>
              <dd>{venue}</dd>
            </div>
            <div>
              <dt>
                {t("fee")} · {format(rate * 100, 2)}%
              </dt>
              <dd>
                {format(fee)} {asset}
              </dd>
            </div>
            {trade && (
              <>
                <div>
                  <dt>{t("receive")}</dt>
                  <dd>
                    {estimate > 0
                      ? (details ? "" : "≈ ") +
                        show(format(estimate)) +
                        " " +
                        (details?.to ?? dest.symbol)
                      : "—"}
                  </dd>
                </div>
                {details && (
                  <div>
                    <dt>{t("sourceLabel")}</dt>
                    <dd>{details.source.replace("sample", t("offline"))}</dd>
                  </div>
                )}
              </>
            )}
            {!trade && !order && n > 0 && !insufficient && (
              <div>
                <dt>{t("after")}</dt>
                <dd>
                  {show(format(available + (deposit ? n : -n)))} {asset}
                </dd>
              </div>
            )}
            {order?.status === "completed" && order.to && (
              <div>
                <dt>{t("available")}</dt>
                <dd>
                  {show(format(funds(order.to).available))} {order.to}
                </dd>
              </div>
            )}
          </dl>
          <p>{t("noMoney")}</p>
        </section>
      </div>
      <Activity type={type} />
    </div>
  );
}
