import { useState } from "react";
import { send, problem } from "@/lib/session";
import { useData } from "./state";
import type { Translate } from "@/lib/content";

export function ChangePassword() {
  const { user, t } = useData();
  const [busy, wait] = useState(false);
  const [msg, report] = useState<Parameters<Translate>[0]>();
  return (
    <form
      className="wd-form"
      method="post"
      action="/api/session"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const password = String(data.get("password")),
          newPassword = String(data.get("newPassword"));
        if (data.get("repeat") !== newPassword) {
          report("mismatch");
          return;
        }
        wait(true);
        report(undefined);
        const result = await send("change", {
          password,
          newPassword,
          userId: user.id,
        });
        if (result === 204) {
          form.reset();
          report("changed");
        } else report(problem(result));
        wait(false);
      }}
    >
      <h2>{t("changePassword")}</h2>
      <input hidden readOnly autoComplete="username" value={user.username} />
      <label>
        {t("password")}
        <input
          type="password"
          required
          name="password"
          autoComplete="current-password"
          maxLength={256}
        />
      </label>
      <label>
        {t("newPassword")}
        <input
          type="password"
          required
          name="newPassword"
          autoComplete="new-password"
          maxLength={256}
        />
      </label>
      <small>{t("passwordRules")}</small>
      <label>
        {t("confirmPassword")}
        <input
          type="password"
          required
          name="repeat"
          autoComplete="new-password"
          maxLength={256}
        />
      </label>
      {msg && <p role={msg === "changed" ? "status" : "alert"}>{t(msg)}</p>}
      <button className="wd-primary" disabled={busy}>
        {busy ? "…" : t("changePassword")}
      </button>
    </form>
  );
}
