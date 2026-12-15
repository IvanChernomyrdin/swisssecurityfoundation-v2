import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { catalogue, initial, type Account, type Feed } from "./model";
import { useLanguage } from "@/lib/content";

import { useWallet } from "./wallet";
import {
  send,
  session,
  clearSandbox,
  sandboxKey,
  type Identity,
} from "@/lib/session";
function useWorkspace(user: Identity) {
  const key = sandboxKey(user.id);
  const wallet = useWallet(user.id);
  const { funds, ledger } = wallet;
  const [logoutError, logoutFailed] = useState(false);
  const [blocked, block] = useState(false);
  function leave() {
    clearSandbox(user.id);
    block(true);
    location.replace("/portal");
  }
  async function logout(all = false) {
    const status = await send(all ? "logoutAll" : "logout", {
      userId: user.id,
    });
    if (status === 204 || status === 401) leave();
    else logoutFailed(true);
  }
  useEffect(() => {
    let live = true;
    const check = async () => {
      if (document.hidden) return;
      const next = await session().catch(() => undefined);
      if (live && next !== undefined && next?.id !== user.id) leave();
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) location.reload();
    };
    const timer = setInterval(check, 30000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", restore);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", restore);
    };
  }, [user.id]);

  const { t, lang } = useLanguage();
  const [account, set] = useState<Account>(() => ({
    ...initial(),
    name: user.name,
  }));
  const [loaded, ready] = useState(false);
  const [failed, fail] = useState(false);
  const [feed, setFeed] = useState<Feed>({});
  const [busy, loading] = useState(false);
  const [now, tick] = useState(0);
  const pending = useRef(false);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) {
        const a = JSON.parse(raw);
        if (["watch", "cases", "files"].every((k) => Array.isArray(a[k])))
          set({
            watch: a.watch,
            hidden: !!a.hidden,
            cases: a.cases,
            files: a.files,
            name: user.name,
          });
      }
    } catch {
      fail(true);
    }
    ready(true);
  }, []);
  useEffect(() => {
    if (loaded)
      try {
        sessionStorage.setItem(
          key,
          JSON.stringify({ ...account, name: undefined }),
        );
      } catch {
        fail(true);
      }
  }, [account, loaded]);
  const refresh = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    loading(true);
    try {
      const res = await fetch("/api/markets", {
        cache: "no-store",
        signal: AbortSignal.timeout(6500),
      });
      if (!res.ok) throw Error();
      const data: Feed = await res.json();
      if (!data.crypto?.quotes?.length) throw Error();
      setFeed(data);
    } catch {
      setFeed((prev) =>
        prev.crypto
          ? { ...prev, crypto: { ...prev.crypto, fetched: "1970-01-01" } }
          : {},
      );
    } finally {
      loading(false);
      pending.current = false;
      tick(Date.now());
    }
  }, []);
  useEffect(() => {
    void refresh();
    const id = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 60000);
    return () => clearInterval(id);
  }, [refresh]);
  const quotes = useMemo(() => catalogue(feed), [feed]);
  const held = quotes
    .map((q) => ({ ...q, ...funds(q.symbol) }))
    .filter((q) => q.total > 0)
    .sort((a, b) => b.total * b.price - a.total * a.price);
  const total = held.reduce((n, q) => n + q.total * q.price, 0);
  const locked = held.reduce((n, q) => n + q.reserved * q.price, 0);
  const missing = Object.keys(ledger?.balances ?? {}).filter(
    (s) => !quotes.some((q) => q.symbol === s) && funds(s).total > 0,
  );
  const status: "offline" | "stale" | "updated" =
    !feed.crypto || !feed.fiat
      ? "offline"
      : now - Date.parse(feed.crypto.fetched) > 900000 ||
          quotes.some(
            (q) =>
              q.source === "CoinGecko" && now - Date.parse(q.updated) > 1800000,
          )
        ? "stale"
        : "updated";
  const format = (num: number, digits = 8) =>
    num.toLocaleString(lang, { maximumFractionDigits: digits });
  const usd = (num: number) =>
    num.toLocaleString(lang, {
      currency: "USD",
      style: "currency",
      minimumFractionDigits: 2,
      maximumFractionDigits: Math.abs(num) < 1 ? 8 : 2,
    });
  const show = (val: string) => (account.hidden ? "••••••" : val);
  const money = (num: number) => show(usd(num));
  const date = (time: number | string) =>
    new Date(time).toLocaleString(lang, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  function patch(data: Partial<Account>) {
    set((prev) => ({ ...prev, ...data }));
  }
  const watch = (symbol: string) =>
    patch({
      watch: account.watch.includes(symbol)
        ? account.watch.filter((k) => k !== symbol)
        : [...account.watch, symbol],
    });
  return {
    ...wallet,
    user,
    logout,
    logoutError,
    blocked,
    account,
    patch,
    watch,
    failed,
    loaded,
    feed,
    pricesReady: now !== 0,
    quotes,
    held,
    missing,
    total,
    locked,
    refresh,
    busy,
    status,
    t,
    lang,
    format,
    usd,
    money,
    date,
    show,
  };
}
const Context = createContext<ReturnType<typeof useWorkspace> | null>(null);
export function Data({
  children,
  user,
}: {
  children: ReactNode;
  user: Identity;
}) {
  const value = useWorkspace(user);
  if (value.blocked) return null;
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useData() {
  return useContext(Context)!;
}
