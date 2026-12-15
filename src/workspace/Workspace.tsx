import type { Identity } from "@/lib/session";
import { useContext, useEffect, useState } from "react";
import { Link, useSearch } from "@tanstack/react-router";
import {
  ShoppingCart,
  Banknote,
  LayoutDashboard,
  Wallet,
  ChartNoAxesCombined,
  ArrowDownToLine,
  ArrowUpFromLine,
  Users,
  Building2,
  ArrowLeftRight,
  ChartCandlestick,
  MessagesSquare,
  Files,
  BadgeCheck,
  Layers,
  UserRound,
  ShieldCheck,
  Menu,
  LogOut,
  RefreshCw,
  FlaskConical,
  ChevronsLeft,
  ChevronsRight,
  type LucideIcon,
} from "lucide-react";
import { Brand } from "@/components/Shell";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { WorkspacePreferences } from "@/lib/site-controls";
import { Data, useData } from "./state";
import { pages, methods, type Page, type Method } from "./model";
import { Overview, Directory } from "./Markets";
import { Activity, Workflow } from "./Workflow";
import { Services } from "./Services";
import "./workspace.css";

const icons: Record<Page, LucideIcon> = {
  dashboard: LayoutDashboard,
  wallet: Wallet,
  transactions: ChartNoAxesCombined,
  deposit: ArrowDownToLine,
  withdraw: ArrowUpFromLine,
  p2p: Users,
  c2b: Building2,
  buy: ShoppingCart,
  sell: Banknote,
  swap: ArrowLeftRight,
  market: ChartCandlestick,
  cases: MessagesSquare,
  documents: Files,
  verification: BadgeCheck,
  accounts: Layers,
  profile: UserRound,
  security: ShieldCheck,
};
const groups = [
  "portfolioGroup",
  "paymentsGroup",
  "clientGroup",
  "accountGroup",
] as const;
const end = pages.indexOf("market") + 1;
const sections = [
  pages.slice(0, 3),
  pages.slice(3, end),
  pages.slice(end, end + 3),
  pages.slice(end + 3),
];
function Frame({ page }: { page: Page }) {
  const { asset, repeat } = useSearch({ from: "/app/$page" });
  const {
    pricesReady,
    t,
    ledger,
    ledgerError,
    sync,
    funds,
    show,
    format,
    account,
    logout,
    logoutError,
    failed,
    refresh,
    busy,
    status,
    feed,
    date,
    missing,
  } = useData();
  const preferences = useContext(WorkspacePreferences);
  const [menu, toggle] = useState(false);
  const [mini, compact] = useState(false);
  const label = (p: Page) =>
    t(p === "profile" ? "profilePage" : p === "accounts" ? "accountsPage" : p);
  const title = label(page);
  useEffect(() => {
    document.title = title + " · Arven Ridge Digital";
    return () => {
      document.title = "Arven Ridge Digital";
    };
  }, [title]);
  function item(p: Page) {
    const Icon = icons[p];
    return (
      <Link
        key={p}
        to="/app/$page"
        params={{ page: p }}
        activeOptions={{ includeSearch: false }}
        title={label(p)}
        aria-label={label(p)}
        aria-current={page === p ? "page" : undefined}
        onClick={() => toggle(false)}
      >
        <Icon size={18} />
        <span>{label(p)}</span>
      </Link>
    );
  }
  const nav = (
    <nav className="wd-links" aria-label={t("portal")}>
      {sections.map((s, i) => (
        <div key={i}>
          <p>{t(groups[i])}</p>
          {s.map(item)}
        </div>
      ))}
      <button
        type="button"
        onClick={() => void logout()}
        aria-label={t("exitDemo")}
        title={t("exitDemo")}
      >
        <LogOut size={18} />
        <span>{t("exitDemo")}</span>
      </button>
      {logoutError && <span role="alert">{t("authError")}</span>}
    </nav>
  );
  return (
    <div className="wd" data-mini={mini}>
      <aside className="wd-side">
        <div className="wd-logo">
          <Brand workspace />
          <button
            onClick={() => compact(!mini)}
            aria-label={t("menu")}
            aria-expanded={!mini}
          >
            {mini ? <ChevronsRight /> : <ChevronsLeft />}
          </button>
        </div>
        {nav}
      </aside>
      <div className="wd-body">
        <header className="wd-top">
          <Brand workspace />
          <span className="wd-crumb">
            {t(groups[sections.findIndex((s) => s.includes(page))])} <b>/</b>{" "}
            {title}
          </span>
          <div className="wd-prefs">{preferences}</div>
          <Link
            className="wd-user"
            to="/app/$page"
            params={{ page: "profile" }}
            aria-label={label("profile")}
          >
            {account.name.slice(0, 2).toUpperCase()}
          </Link>
        </header>
        <main id="main" className="wd-main">
          <div className="wd-demo">
            <FlaskConical size={16} />
            <b>{t("demoMode")}</b>
            <span>{t("demoHint")}</span>
          </div>
          {failed && <p role="alert">{t("localFail")}</p>}
          <div className="wd-title">
            <h1>{title}</h1>
            {pages.indexOf(page) < end && (
              <button
                className="wd-feed"
                onClick={() => {
                  void sync();
                  void refresh();
                }}
                disabled={busy}
                title={t("refresh")}
                aria-label={t("refresh")}
              >
                <i data-state={status} />
                {busy ? "…" : t(status)}
                {feed.crypto && status === "updated"
                  ? " · " + date(feed.crypto.fetched)
                  : ""}
                <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
              </button>
            )}
          </div>
          {!!missing.length && (
            <p role="alert">
              {t("noPrice")} ·{" "}
              {missing
                .map((s) => show(format(funds(s).total)) + " " + s)
                .join(", ")}
            </p>
          )}
          {ledgerError && (
            <p className="wd-note" role="alert">
              {t("ledgerError")}{" "}
              <button onClick={() => void sync()}>{t("refresh")} ↻</button>
            </p>
          )}
          {(!ledger && (pages.indexOf(page) < end || page === "accounts")) ||
          (!pricesReady && methods.some((m) => m === page)) ? (
            <div className="wd-empty" role="status">
              {ledgerError ? "—" : "…"}
            </div>
          ) : page === "dashboard" ? (
            <Overview />
          ) : page === "wallet" || page === "market" ? (
            <Directory key={page} market={page === "market"} />
          ) : page === "transactions" ? (
            <Activity />
          ) : methods.some((m) => m === page) ? (
            <Workflow
              key={page + ":" + (repeat ?? asset ?? "")}
              repeat={repeat}
              type={page as Method}
              initialAsset={asset}
            />
          ) : (
            <Services key={page} page={page} />
          )}
          <footer className="wd-foot">
            <span>Arven Ridge Digital · {t("demoMode")}</span>
            <a
              target="_blank"
              rel="noopener noreferrer"
              href="https://www.coingecko.com/"
            >
              CoinGecko ↗
            </a>
            <a
              target="_blank"
              rel="noopener noreferrer"
              href="https://frankfurter.dev/"
            >
              Frankfurter ↗
            </a>
          </footer>
        </main>
      </div>
      <nav className="wd-bottom" aria-label={t("menu")}>
        {sections[0].map(item)}
        <button
          data-active={pages.indexOf(page) > 2}
          onClick={() => toggle(true)}
        >
          <Menu size={18} />
          {t("more")}
        </button>
      </nav>
      <Dialog open={menu} onOpenChange={toggle}>
        <DialogContent className="drawer wd-drawer" closeLabel={t("close")}>
          <DialogTitle>{t("menu")}</DialogTitle>
          <DialogDescription className="sr-only">
            {t("demoHint")}
          </DialogDescription>
          {nav}
        </DialogContent>
      </Dialog>
    </div>
  );
}
export function Workspace({ page, user }: { page: Page; user: Identity }) {
  return (
    <Data user={user}>
      <Frame page={page} />
    </Data>
  );
}
