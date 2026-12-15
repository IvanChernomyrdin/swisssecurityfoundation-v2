import { useEffect, useCallback, useMemo, useRef, useState } from "react";
import { emptyFunds, type Ledger, type Offer } from "./model";
import { ledgerReader } from "./ledger-reader";
import { clearSandbox } from "@/lib/session";

type Problem =
  | "expired"
  | "insufficient"
  | "invalidAmount"
  | "waitLogin"
  | "ledgerError"
  | "noPrice";
async function api<T>(
  owner: string,
  command?: Record<string, string>,
): Promise<T> {
  const response = await fetch("/api/wallet", {
    method: command ? "POST" : "GET",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(9000),
    headers: command
      ? { "X-ARD": "1", "Content-Type": "application/json" }
      : {},
    body: command ? JSON.stringify({ ...command, owner }) : undefined,
  });
  if (response.status === 401) {
    clearSandbox(owner);
    location.replace("/portal");
  }
  if (!response.ok) throw response.status;
  const body = await response.json();
  if (body.owner && body.owner !== owner) {
    clearSandbox(owner);
    location.replace("/portal");
    throw 401;
  }
  return body;
}

export function useWallet(owner: string) {
  const [ledger, update] = useState<Ledger>();
  const [ledgerError, fail] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const [writing, lock] = useState(false);
  const writeLock = useRef(false);
  const pending = ledger?.orders.some((o) => o.status === "pending");
  const reader = useMemo(
    () =>
      ledgerReader(
        () => api<Ledger>(owner),
        (data) => {
          update(data);
          fail(false);
        },
        () => fail(true),
      ),
    [owner],
  );
  const sync = useCallback(() => {
    if (!writeLock.current) return reader.sync();
  }, [reader]);
  useEffect(() => {
    void sync();
    const check = () => {
      if (!document.hidden) void sync();
    };
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(check, pending ? 900 : 15000);
    return () => {
      reader.invalidate();
      clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [reader, sync, pending]);
  async function send<T>(action: string, fields: Record<string, string>) {
    if (writeLock.current) return;
    writeLock.current = true;
    lock(true);
    setProblem(undefined);
    reader.invalidate();
    let failed = false;
    try {
      const reply = await api<T>(owner, { ...fields, action });
      fail(false);
      return reply;
    } catch (e) {
      failed = true;
      setProblem(
        e === 409
          ? "expired"
          : e === 422
            ? "insufficient"
            : e === 400
              ? "invalidAmount"
              : e === 429
                ? "waitLogin"
                : e === 424
                  ? "noPrice"
                  : "ledgerError",
      );
    } finally {
      writeLock.current = false;
      lock(false);
      if (failed) void sync();
    }
  }
  async function transact(action: "confirm" | "cancel" | "reset", id = "") {
    const data = await send<Ledger>(action, { id });
    if (data) update(data);
    return data;
  }
  return {
    ledger,
    orders: ledger?.orders ?? [],
    funds: (asset: string) => ledger?.balances[asset] ?? emptyFunds,
    ledgerError,
    sync,
    writing,
    problem,
    setProblem,
    transact,
    requestQuote: (fields: Record<string, string>) =>
      send<Offer>("quote", fields),
  };
}
