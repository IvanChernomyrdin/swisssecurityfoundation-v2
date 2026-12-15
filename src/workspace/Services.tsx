import { ChangePassword } from "./ChangePassword";
import { send } from "@/lib/session";
import { useContext, useState } from "react";
import { Link } from "@tanstack/react-router";
import { FileText, Plus, Trash2, Upload, ShieldCheck } from "lucide-react";
import { WorkspacePreferences } from "@/lib/site-controls";
import { useData } from "./state";
import { initial, type Page } from "./model";
import { brand } from "@/lib/site";

function Cases() {
  const { account, patch, t, date } = useData();
  const [subject, title] = useState("");
  const [message, body] = useState("");
  const [note, write] = useState("");
  const [selected, open] = useState("");
  const active = account.cases.find((c) => c.id === selected);
  function update(close = false) {
    if (!active) return;
    const text = note.trim();
    patch({
      cases: [
        {
          ...active,
          closed: close,
          time: Date.now(),
          notes: text ? [...active.notes, text] : active.notes,
        },
        ...account.cases.filter((c) => c.id !== selected),
      ],
    });
    write("");
  }
  return (
    <div className="wd-grid">
      <section className="wd-card">
        <div className="wd-row">
          <h2>{t("cases")}</h2>
          <button className="wd-secondary" onClick={() => open("")}>
            <Plus size={15} />
            {t("newCase")}
          </button>
        </div>
        {!account.cases.length && <p className="wd-empty">{t("empty")}</p>}
        {account.cases.map((c) => (
          <button
            key={c.id}
            className="wd-watch wd-row"
            onClick={() => {
              open(c.id);
              write("");
            }}
          >
            <span>
              {c.title}
              <small>
                {c.id} · {date(c.time)}
              </small>
            </span>
            <span className="wd-status">
              {t(c.closed ? "resolved" : "pending")}
            </span>
          </button>
        ))}
      </section>
      <section className="wd-card wd-stack">
        <h2>{active?.title || t("newCase")}</h2>
        <p>{t("localOnly")}</p>
        {active ? (
          <>
            {active.notes.map((n, i) => (
              <div className="wd-note" key={i}>
                {n}
              </div>
            ))}
            {active.closed ? (
              <button className="wd-secondary" onClick={() => update()}>
                {t("reopenCase")}
              </button>
            ) : (
              <form
                className="wd-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (note.trim()) update();
                }}
              >
                <label>
                  {t("reply")}
                  <textarea
                    value={note}
                    maxLength={700}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
                <div className="wd-buttons">
                  <button disabled={!note.trim()} className="wd-primary">
                    {t("save")}
                  </button>
                  <button
                    type="button"
                    className="wd-secondary"
                    onClick={() => update(true)}
                  >
                    {t("resolve")}
                  </button>
                </div>
              </form>
            )}
          </>
        ) : (
          <form
            className="wd-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!subject.trim() || !message.trim()) return;
              const id = "C-" + crypto.randomUUID().slice(0, 6).toUpperCase();
              patch({
                cases: [
                  {
                    id,
                    title: subject.trim(),
                    notes: [message.trim()],
                    closed: false,
                    time: Date.now(),
                  },
                  ...account.cases,
                ],
              });
              title("");
              body("");
              open(id);
              write("");
            }}
          >
            <label>
              {t("subject")}
              <input
                maxLength={70}
                value={subject}
                onChange={(e) => title(e.target.value)}
              />
            </label>
            <label>
              {t("question")}
              <textarea
                rows={4}
                maxLength={700}
                value={message}
                onChange={(e) => body(e.target.value)}
              />
            </label>
            <button
              className="wd-primary"
              disabled={!subject.trim() || !message.trim()}
            >
              {t("newCase")}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

function Documents() {
  const { account, patch, t, date, format } = useData();
  const [error, warn] = useState(false);
  return (
    <div className="wd-grid">
      <section className="wd-card wd-stack">
        <h2>{t("documents")}</h2>
        <p>{t("noKyc")}</p>
        <label className="wd-upload">
          <Upload />
          <b>{t("choose")}</b>
          {t("fileInfo")}
          <input
            type="file"
            className="sr-only"
            accept="image/png,image/jpeg,application/pdf"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              if (
                !["image/png", "image/jpeg", "application/pdf"].includes(
                  file.type,
                ) ||
                file.size > 10 * 1024 * 1024 ||
                !file.size
              ) {
                warn(true);
                return;
              }
              warn(false);
              patch({
                files: [
                  {
                    id: crypto.randomUUID(),
                    name: file.name,
                    size: file.size,
                    time: Date.now(),
                  },
                  ...account.files,
                ],
              });
            }}
          />
        </label>
        {error && (
          <p role="alert" className="wd-down">
            {t("fileInfo")}
          </p>
        )}
      </section>
      <section className="wd-card">
        <h2>
          {t("documents")} · {account.files.length}
        </h2>
        {!account.files.length && <p className="wd-empty">{t("empty")}</p>}
        {account.files.map((f) => (
          <div key={f.id} className="wd-row wd-watch">
            <FileText size={17} />
            <span>
              {f.name}
              <small>
                {format(f.size / 1024, 1)} KiB · {date(f.time)}
              </small>
            </span>
            <button
              aria-label={t("remove") + " " + f.name}
              onClick={() =>
                patch({ files: account.files.filter((v) => v.id !== f.id) })
              }
            >
              <Trash2 size={17} />
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
function Accounts() {
  const { t, user, account, ledger, format, show, funds } = useData();
  const assets = Object.keys(ledger?.balances ?? {})
    .filter((symbol) => funds(symbol).total > 0)
    .sort();
  return (
    <div className="wd-grid">
      <section className="wd-card wd-stack">
        <h2>{t("accountsPage")}</h2>
        <dl className="wd-dl">
          <div>
            <dt>{t("displayName")}</dt>
            <dd>{account.name}</dd>
          </div>
          <div>
            <dt>{t("reference")}</dt>
            <dd>{user.id}</dd>
          </div>
          <div>
            <dt>{t("statusLabel")}</dt>
            <dd>{t("sandbox")}</dd>
          </div>
        </dl>
        <p>{t("demoHint")}</p>
        <div className="wd-buttons">
          <Link
            className="wd-primary"
            to="/app/$page"
            params={{ page: "deposit" }}
          >
            {t("deposit")}
          </Link>
          <Link
            className="wd-secondary"
            to="/app/$page"
            params={{ page: "transactions" }}
          >
            {t("history")}
          </Link>
        </div>
      </section>
      <section className="wd-card">
        <h2>{t("wallet")}</h2>
        {!assets.length && (
          <Link
            className="wd-fund-link"
            to="/app/$page"
            params={{ page: "deposit" }}
          >
            {t("emptyWallet")} →
          </Link>
        )}
        {assets.map((symbol) => {
          const { available, reserved } = funds(symbol);
          return (
            <div className="wd-watch wd-row" key={symbol}>
              <span>
                {symbol}
                <small>
                  {t("available")} · {show(format(available))}
                </small>
                <small>
                  {t("locked")} · {show(format(reserved))}
                </small>
              </span>
              {available > 0 && (
                <Link
                  className="wd-secondary"
                  to="/app/$page"
                  params={{ page: "withdraw" }}
                  search={{ asset: symbol }}
                >
                  {t("withdraw")} →
                </Link>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}

export function Services({ page }: { page: Page }) {
  const {
    account,
    patch,
    t,
    user,
    logout,
    logoutError,
    transact,
    writing,
    problem,
  } = useData();
  const [saving, wait] = useState(false);
  const [failed, fail] = useState(false);
  const [name, edit] = useState(account.name);
  const [saved, done] = useState(false);
  const [reset, ask] = useState(false);
  const preferences = useContext(WorkspacePreferences);
  if (page === "accounts") return <Accounts />;
  if (page === "cases") return <Cases />;
  if (page === "documents") return <Documents />;
  return (
    <div className="wd-grid">
      <section className="wd-card wd-stack">
        {page === "profile" ? (
          <>
            <h2>{t("profilePage")}</h2>
            <form
              className="wd-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!name.trim() || saving) return;
                wait(true);
                fail(false);
                const result = await send("profile", {
                  userId: user.id,
                  name: name.trim(),
                });
                if (result === 204) {
                  patch({ name: name.trim() });
                  done(true);
                } else fail(true);
                wait(false);
              }}
            >
              <label>
                {t("displayName")}
                <input
                  maxLength={50}
                  value={name}
                  onChange={(e) => {
                    edit(e.target.value);
                    done(false);
                  }}
                />
              </label>
              <label>
                {t("username")}
                <input readOnly value={user.username} />
              </label>
              <label>
                {t("emailAddress")}
                <input readOnly value={user.email || "—"} />
              </label>
              <div className="wd-prefs">{preferences}</div>
              <button className="wd-primary" disabled={!name.trim() || saving}>
                {t(saved ? "saved" : "save")}
              </button>
              {failed && <p role="alert">{t("authError")}</p>}
            </form>
          </>
        ) : page === "security" ? (
          <>
            <ShieldCheck size={32} />
            <h2>{t("security")}</h2>
            <ChangePassword />
            <label>
              <input
                type="checkbox"
                checked={account.hidden}
                onChange={() => patch({ hidden: !account.hidden })}
              />{" "}
              {t("visibility")} · ••••
            </label>
            {reset ? (
              <>
                <p>{t("resetWarning")}</p>
                <div className="wd-buttons">
                  <button className="wd-secondary" onClick={() => ask(false)}>
                    {t("cancel")}
                  </button>
                  <button
                    className="wd-primary"
                    disabled={writing}
                    onClick={async () => {
                      if (!(await transact("reset"))) return;
                      patch({ ...initial(), name: account.name });
                      ask(false);
                      done(true);
                    }}
                  >
                    {t("resetDemo")}
                  </button>
                </div>
              </>
            ) : (
              <button
                className="wd-secondary"
                onClick={() => {
                  ask(true);
                  done(false);
                }}
              >
                {t("resetDemo")}
              </button>
            )}
            {saved && <p role="status">{t("saved")}</p>}
            {reset && problem && <p role="alert">{t(problem)}</p>}
            <button
              type="button"
              className="wd-primary"
              onClick={() => void logout()}
            >
              {t("exitDemo")}
            </button>
            <button
              type="button"
              className="wd-secondary"
              onClick={() => void logout(true)}
            >
              {t("logoutAll")}
            </button>
            {logoutError && <p role="alert">{t("authError")}</p>}
          </>
        ) : (
          <>
            <h2>{t("verification")}</h2>
            <dl className="wd-dl">
              <div>
                <dt>{t("reference")}</dt>
                <dd>{user.id}</dd>
              </div>
              <div>
                <dt>{t("displayName")}</dt>
                <dd>{account.name}</dd>
              </div>
              <div>
                <dt>{t("statusLabel")}</dt>
                <dd>{t("sandbox")}</dd>
              </div>
              <div>
                <dt>{t("verification")}</dt>
                <dd>{t("unverified")}</dd>
              </div>
            </dl>
            <p>{t("noKyc")}</p>
          </>
        )}
      </section>
      <section className="wd-card wd-stack">
        <h2>{brand}</h2>
        <p>{t("localOnly")}</p>
        {(
          ["profile", "security", "documents", "verification", "cases"] as const
        )
          .filter((k) => k !== page)
          .map((k) => (
            <Link
              className="wd-row wd-service-link"
              key={k}
              to="/app/$page"
              params={{ page: k }}
            >
              {t(k === "profile" ? "profilePage" : k)}
              <span>↗</span>
            </Link>
          ))}
      </section>
    </div>
  );
}
