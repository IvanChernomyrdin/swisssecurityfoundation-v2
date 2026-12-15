import { useEffect, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  UserRound,
} from "lucide-react";
import { useLanguage, type Translate } from "@/lib/content";
import { session, send, problem } from "@/lib/session";
import { Button } from "./ui/button";

export function AccessForm() {
  const { t } = useLanguage();
  const [creating, mode] = useState(false);
  const [visible, show] = useState(false);
  const [busy, wait] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, warn] = useState<Parameters<Translate>[0]>();
  useEffect(() => {
    let live = true;
    setReady(true);
    session()
      .then((user) => {
        if (live && user) location.replace("/app/dashboard");
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return (
    <>
      <h1>{t(creating ? "activate" : "signIn")}</h1>
      <p className="access-intro">
        {t(creating ? "inviteHint" : "portalDemo")}
      </p>
      <form
        className="sample-access"
        key={String(creating)}
        method="post"
        action="/api/session"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const data = new FormData(e.currentTarget);
          const username = String(data.get("username")).trim();
          const password = String(data.get("password"));
          if (creating && data.get("confirm") !== password) {
            warn("mismatch");
            return;
          }
          wait(true);
          warn(undefined);
          const result = creating
            ? await send("activate", {
                username,
                password,
                code: String(data.get("code")).trim(),
              })
            : await send("login", { username, password });
          if (result === 204) {
            location.replace("/app/dashboard");
            return;
          }
          warn(result === 401 && creating ? "badCode" : problem(result));
          wait(false);
        }}
      >
        <div>
          <label htmlFor="user">{t("username")}</label>
          <div className="sample-field">
            <UserRound size={18} />
            <input
              autoComplete="username"
              id="user"
              name="username"
              required
              maxLength={48}
              autoCapitalize="none"
              spellCheck={false}
            />
          </div>
        </div>
        {creating && (
          <div>
            <label htmlFor="code">{t("invite")}</label>
            <div className="sample-field">
              <KeyRound size={18} />
              <input
                id="code"
                name="code"
                autoComplete="one-time-code"
                autoCapitalize="none"
                spellCheck={false}
                required
                maxLength={64}
              />
            </div>
          </div>
        )}
        <div>
          <label htmlFor="pass">
            {t(creating ? "newPassword" : "password")}
          </label>
          <div className="sample-field">
            <LockKeyhole size={18} />
            <input
              id="pass"
              type={visible ? "text" : "password"}
              name="password"
              autoComplete={creating ? "new-password" : "current-password"}
              required
              maxLength={256}
            />
            <button
              type="button"
              onClick={() => show(!visible)}
              aria-pressed={visible}
              aria-label={t(visible ? "hideDemo" : "showDemo")}
            >
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          {creating && <small>{t("passwordRules")}</small>}
        </div>
        {creating && (
          <div>
            <label htmlFor="confirm">{t("confirmPassword")}</label>
            <div className="sample-field">
              <LockKeyhole size={18} />
              <input
                type={visible ? "text" : "password"}
                id="confirm"
                name="confirm"
                required
                maxLength={256}
                autoComplete="new-password"
              />
            </div>
          </div>
        )}
        {error && <p role="alert">{t(error)}</p>}
        <Button type="submit" disabled={!ready || busy}>
          {busy ? "…" : t(creating ? "activate" : "signIn")}
          <ArrowRight size={17} />
        </Button>
        <button
          type="button"
          className="access-switch"
          disabled={!ready || busy}
          onClick={() => {
            mode(!creating);
            show(false);
            warn(undefined);
          }}
        >
          {t(creating ? "signIn" : "firstLogin")}
        </button>
      </form>
    </>
  );
}
