import { createIsomorphicFn } from "@tanstack/react-start";

export type Identity = {
  id: string;
  username: string;
  name: string;
  email: string;
};
export const sandboxKey = (id: string) => "ard.sim.2." + id;
export function clearSandbox(id: string) {
  try {
    sessionStorage.removeItem(sandboxKey(id));
  } catch {}
}

const read = createIsomorphicFn()
  .server(async () => {
    const { getRequest, setResponseHeader } =
      await import("@tanstack/react-start/server");
    const { sessionRoute } = await import("@/server/session.server");
    setResponseHeader("Cache-Control", "private, no-store");
    return sessionRoute(getRequest(), true);
  })
  .client(() =>
    fetch("/api/session", {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    }),
  );

export async function session(): Promise<Identity | null> {
  const res = await read();
  if (res.status === 401) return null;
  if (!res.ok) throw Error("session unavailable");
  const user = (await res.json()) as Identity;
  if (!user?.id || !user.username) throw Error("invalid session");
  return user;
}

export async function send(
  action: "login" | "activate" | "logout" | "profile" | "change" | "logoutAll",
  data: Record<string, string> = {},
) {
  try {
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-ARD": "1" },
      body: JSON.stringify({ ...data, action }),
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    return res.status;
  } catch {
    return 503;
  }
}
export const problem = (status: number) =>
  status === 401
    ? "badLogin"
    : status === 429
      ? "waitLogin"
      : status === 422
        ? "passwordRules"
        : "authError";
