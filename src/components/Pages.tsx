import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  CircleCheck,
  CircleAlert,
  ChevronDown,
  Mail,
  Phone,
  Send,
  Search,
} from "lucide-react";
import { MapCard, TelegramLink } from "./Shell";
import { Button } from "./ui/button";
import { groups, topics, useLanguage, type Translate } from "@/lib/content";
import { map, publicContacts } from "@/lib/site";
import { selectArticles, type Article } from "@/lib/article";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "./ui/dialog";
import { People } from "./People";

type Message = Parameters<Translate>[0];

export function PageTitle({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-title frame">
      <h1>{title}</h1>
      {children && <div className="page-intro">{children}</div>}
    </header>
  );
}

type Feature = { title: string; text: string; image: string; output?: string };
function FeatureList({
  entries,
  title,
}: {
  entries: Feature[];
  title: string;
}) {
  const panel = useId();
  const [picked, setPicked] = useState(0);
  const entry = entries[picked];
  return (
    <section className="page-section frame">
      <h2>{title}</h2>
      <div className="feature-grid">
        <div className="feature-list">
          {entries.map((item, index) => (
            <article key={index}>
              <h3>
                <button
                  type="button"
                  aria-expanded={picked === index}
                  aria-controls={panel + index}
                  onClick={() => setPicked(index)}
                >
                  {item.title}
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
              </h3>
              <div
                className="feature-description"
                hidden={picked !== index}
                id={panel + index}
              >
                <p>{item.text}</p>
                {item.output && <p className="output">{item.output}</p>}
              </div>
            </article>
          ))}
        </div>
        <figure className="feature-visual" key={entry.image}>
          <img
            src={"/assets/" + entry.image + ".webp"}
            alt=""
            loading="lazy"
            decoding="async"
            width="764"
            height="508"
          />
          <figcaption>{entry.title}</figcaption>
        </figure>
      </div>
    </section>
  );
}

const images = ["facade", "records", "control", "traces"];

function ReviewSteps() {
  const { t } = useLanguage();
  return (
    <section className="page-section frame workflow">
      <h2>{t("process")}</h2>
      <ol>
        {(["scope", "review", "deliver"] as const).map((key, i) => (
          <li key={key}>
            <span>0{i + 1}</span>
            <h3>{t(key)}</h3>
            <p>{t(`${key}Text`)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Membership() {
  const { t } = useLanguage();
  return (
    <section className="page-section frame note-section">
      <div>
        <h2>{t("membership")}</h2>
        <p>{t("membershipText")}</p>
      </div>
      <Button asChild>
        <Link to="/contact">
          {t("talk")}
          <ArrowUpRight size={17} />
        </Link>
      </Button>
    </section>
  );
}

export function AboutPage() {
  const { t } = useLanguage();
  const keys = [
    ["principleIntegrity", "principleIntegrityText"],
    ["principleEvidence", "principleEvidenceText"],
    ["principlePrivacy", "principlePrivacyText"],
    ["principleCollaboration", "collaborationText"],
    ["principleReview", "principleReviewText"],
  ] as const;
  return (
    <>
      <header className="frame page-title about-head">
        <div>
          <p className="page-kicker">Arven Ridge Digital</p>
          <h1>{t("about")}</h1>
          <p className="page-intro">{t("companyIntro")}</p>
          <Link className="text-link" to="/team">
            {t("meet")} <ArrowUpRight size={16} />
          </Link>
        </div>
        <img alt="" src="/assets/facade.webp" width="764" height="508" />
      </header>
      <section className="page-section frame mission-grid">
        <article>
          <h2>{t("mission")}</h2>
          <p>{t("missionText")}</p>
        </article>
        <article>
          <h2>{t("vision")}</h2>
          <p>{t("visionText")}</p>
        </article>
      </section>
      <section className="frame case-study">
        <div>
          <p className="page-kicker">{t("example")}</p>
          <h2>{t("caseTitle")}</h2>
        </div>
        <div>
          <p>{t("caseText")}</p>
          <p>{t("caseResult")}</p>
          <Link className="text-link" to="/journal">
            {t("journal")} <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>
      <FeatureList
        title={t("principles")}
        entries={keys.map(([name, text], i) => ({
          title: t(name),
          text: t(text),
          image: images[i % images.length],
        }))}
      />
    </>
  );
}

export function ServicesPage() {
  const { t } = useLanguage();
  const services = topics(t).map((entry) => ({
    title: entry.title,
    text: entry.summary + " " + entry.detail,
    image: entry.image,
  }));
  services.push({
    title: t("reporting"),
    text: t("reportingText"),
    image: "records",
  });
  services.push({
    title: t("coordination"),
    text: t("collaborationText"),
    image: "facade",
  });
  return (
    <>
      <PageTitle title={t("services")}>
        <p>{t("servicesIntro")}</p>
      </PageTitle>
      <FeatureList title={t("expertise")} entries={services} />
      <ReviewSteps />
      <Membership />
      <p className="frame caution">{t("warning")}</p>
    </>
  );
}

export function GroupsPage() {
  const { t } = useLanguage();
  return (
    <>
      <PageTitle title={t("groups")}>
        <p>{t("groupsIntro")}</p>
      </PageTitle>
      <FeatureList
        title={t("focusAreas")}
        entries={groups(t).map(([title, text], i) => ({
          title,
          text,
          image: images[i % images.length],
          output:
            t("output") +
            " · " +
            t(
              (
                [
                  "out1",
                  "out2",
                  "out3",
                  "out4",
                  "out5",
                  "out6",
                  "out7",
                ] as const
              )[i],
            ),
        }))}
      />
      <Membership />
    </>
  );
}

export function TeamPage() {
  const { t } = useLanguage();
  return (
    <>
      <PageTitle title={t("team")}>
        <p>{t("teamIntro")}</p>
      </PageTitle>
      <People />
      <ReviewSteps />
    </>
  );
}

function Published({ date }: { date: string }) {
  const { lang } = useLanguage();
  return (
    <time dateTime={date}>
      {new Intl.DateTimeFormat(lang, {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(date))}
    </time>
  );
}

export function JournalPage({ articles }: { articles: Article[] }) {
  const { lang, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [order, setOrder] = useState("latest");
  const categories = new Map(
    articles.map((a) => [a.en.category, a[lang].category]),
  );
  const matches = selectArticles(articles, lang, query, category, order);
  return (
    <>
      <PageTitle title={t("journal")}>
        <p>{t("journalIntro")}</p>
      </PageTitle>
      <section className="page-section frame archive" aria-label={t("journal")}>
        <div className="filters" role="search">
          <label>
            <Search size={19} />
            <input
              type="search"
              placeholder={t("search")}
              aria-label={t("search")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              maxLength={150}
            />
          </label>
          <select
            aria-label={t("topic")}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">{t("all")}</option>
            {[...categories].map(([key, title]) => (
              <option value={key} key={key}>
                {title}
              </option>
            ))}
          </select>
          <select
            aria-label={t("sort")}
            value={order}
            onChange={(event) => setOrder(event.target.value)}
          >
            {(["latest", "oldest", "alphabet"] as const).map((k) => (
              <option key={k} value={k}>
                {t(k)}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-results">
          <p role="status">
            {t("results")} · {matches.length} / {articles.length}
          </p>
          {(query || category || order !== "latest") && (
            <button
              type="button"
              className="text-link"
              onClick={() => {
                setQuery("");
                setCategory("");
                setOrder("latest");
              }}
            >
              {t("reset")}
            </button>
          )}
        </div>
        {matches.length > 0 ? (
          <div className="journal-grid">
            {matches.map((article) => (
              <Link
                className="journal-card"
                key={article.key}
                to="/journal/$slug"
                params={{ slug: article.key }}
              >
                <img
                  src={"/assets/" + article.image + ".webp"}
                  alt=""
                  width="764"
                  height="508"
                  loading="lazy"
                />
                <div>
                  <p className="page-kicker">
                    {article[lang].category} · <Published date={article.date} />
                  </p>
                  <h2>{article[lang].title}</h2>
                  <p className="excerpt">{article[lang].body[0]}</p>
                  <span>
                    {t("read")} <ArrowUpRight size={16} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p>{t(articles.length ? "noMatch" : "empty")}</p>
        )}
      </section>
    </>
  );
}

export function ArticlePage({ article }: { article: Article }) {
  const { t, lang } = useLanguage();
  const { category, title, body } = article[lang];
  return (
    <article className="publication">
      <PageTitle title={title}>
        <p>
          {category} · <Published date={article.date} />
        </p>
      </PageTitle>
      <div className="page-section frame article-body">
        <img
          src={"/assets/" + article.image + ".webp"}
          alt=""
          width="764"
          height="508"
        />
        <div>
          {body.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {article.source && (
            <aside>
              <strong>{t("source")}</strong>
              <a
                className="text-link"
                href={article.source.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {article.source.name}
                <ArrowUpRight size={15} />
                <span className="sr-only">{t("newTab")}</span>
              </a>
            </aside>
          )}
          <Link to="/journal" className="text-link">
            ← {t("journal")}
          </Link>
        </div>
      </div>
    </article>
  );
}

type SendStatus =
  | "idle"
  | "pending"
  | "success"
  | "invalid"
  | "unavailable"
  | "failed"
  | "rate";
function InquiryForm() {
  const { t } = useLanguage();
  const [status, setStatus] = useState<SendStatus>("idle");
  const formRef = useRef<HTMLFormElement>(null);
  const [attempt, setAttempt] = useState<{
    key: string;
    fingerprint: string;
  }>();
  const messages = {
    success: "sendSuccess",
    invalid: "sendInvalid",
    unavailable: "sendUnavailable",
    failed: "sendFailed",
    rate: "sendRate",
  } satisfies Partial<Record<SendStatus, Message>>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "pending") return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (
      !form.checkValidity() ||
      String(data.name).trim().length < 2 ||
      String(data.message).trim().length < 10
    ) {
      setStatus("invalid");
      return;
    }
    const fingerprint = JSON.stringify(data);
    const key =
      attempt?.fingerprint === fingerprint ? attempt.key : crypto.randomUUID();
    setAttempt({ key, fingerprint });
    setStatus("pending");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, id: key }),
        signal: AbortSignal.timeout(16000),
      });
      const result = (await response.json()) as { status: SendStatus };
      if (response.ok && result.status === "success") {
        form.reset();
        setAttempt(undefined);
        setStatus("success");
      } else {
        setStatus(
          Object.hasOwn(messages, result.status) && result.status !== "success"
            ? result.status
            : "failed",
        );
      }
    } catch {
      setStatus("failed");
    }
  }

  const outcome = status === "idle" || status === "pending" ? null : status;
  const success = outcome === "success";
  return (
    <>
      <form className="inquiry" ref={formRef} onSubmit={submit} noValidate>
        <h2>{t("contactForm")}</h2>
        <p className="form-guidance">{t("formGuidance")}</p>
        <fieldset disabled={status === "pending"}>
          <label>
            {t("fullName")}
            <input
              name="name"
              pattern=".*\S.*\S.*"
              autoComplete="name"
              required
              minLength={2}
              maxLength={100}
            />
          </label>
          <label>
            {t("emailAddress")}
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          <label>
            {t("question")}
            <textarea
              name="message"
              rows={6}
              required
              minLength={10}
              maxLength={3000}
            />
          </label>
          <div className="form-trap" aria-hidden="true">
            <label>
              Website
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <label className="form-consent">
            <input type="checkbox" name="consent" value="yes" required />
            <span>
              {t("consent")} <Link to="/privacy">{t("privacy")}</Link>
            </span>
          </label>
          <Button type="submit">
            {t(status === "pending" ? "sending" : "send")}
            <Send size={17} />
          </Button>
        </fieldset>
      </form>
      <Dialog
        open={outcome !== null}
        onOpenChange={(open) => {
          if (!open) setStatus("idle");
        }}
      >
        {outcome && (
          <DialogContent
            className="inquiry-result"
            closeLabel={t("close")}
            data-result={outcome}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              const form = formRef.current;
              const invalid = form?.querySelector<HTMLElement>(
                "input:invalid, textarea:invalid",
              );
              const message =
                form?.querySelector<HTMLTextAreaElement>("textarea");
              const short =
                message && message.value.trim().length < 10 ? message : null;
              const submit = form?.querySelector<HTMLButtonElement>(
                "button[type=submit]",
              );
              const focus =
                outcome === "invalid" ? (invalid ?? short ?? submit) : submit;
              focus?.focus();
            }}
          >
            <div className="result-symbol" aria-hidden="true">
              {success ? <CircleCheck size={32} /> : <CircleAlert size={32} />}
            </div>
            <DialogTitle>
              {t(
                success
                  ? "sendSuccess"
                  : outcome === "invalid"
                    ? "reviewFields"
                    : "sendError",
              )}
            </DialogTitle>
            <DialogDescription>
              {t(success ? "thanks" : messages[outcome])}
            </DialogDescription>
            <DialogClose asChild>
              <Button type="button">
                {t(success ? "close" : "backToForm")}
              </Button>
            </DialogClose>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

export function ContactPage() {
  const { t } = useLanguage();
  return (
    <>
      <PageTitle title={t("contactTitle")}>
        <p>{t("contactIntro")}</p>
      </PageTitle>
      <section className="page-section frame contact-layout">
        <div className="contact-details">
          <h2>{t("center")}</h2>
          <dl className="demo-address">
            <dt>{t("demoContacts")}</dt>
            <dd>
              <Mail size={19} />
              {publicContacts.email}
            </dd>
            <dd>
              <Phone size={19} />
              {publicContacts.phone}
            </dd>
          </dl>
          <TelegramLink compact />
          <p>
            {map.city} · {t("demoLocation")}
          </p>
          <MapCard />
        </div>
        <InquiryForm />
      </section>
    </>
  );
}
