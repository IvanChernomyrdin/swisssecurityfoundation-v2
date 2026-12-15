import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Globe2,
  Mail,
  MapPin,
  Menu,
  Phone,
  MessageCircle,
  Moon,
  Send,
  Sun,
} from "lucide-react";
import {
  Language,
  languages,
  menuLanguages,
  useLanguage,
  type Lang,
} from "@/lib/content";
import { WorkspacePreferences, SiteControls } from "@/lib/site-controls";
import { brand, map, navigation, publicContacts } from "@/lib/site";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "./ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

export function Brand({ workspace = false }: { workspace?: boolean }) {
  const { t } = useLanguage();
  return (
    <Link
      className="brand"
      to={workspace ? "/app/$page" : "/"}
      params={workspace ? { page: "dashboard" } : {}}
      aria-label={brand + " · " + t(workspace ? "dashboard" : "home")}
    >
      <span className="brand-mark" aria-hidden="true" />
      <span>
        Arven Ridge<span className="brand-sub">Digital</span>
      </span>
    </Link>
  );
}

function PortalLink() {
  const { t } = useLanguage();
  return (
    <a
      className="portal-link"
      href="/portal"
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("portal") + " · " + t("newTab")}
    >
      {t("portal")}
      <ArrowUpRight size={15} />
    </a>
  );
}

export function Header({
  dark,
  changeTheme,
  changeLanguage,
  openMenu,
}: {
  dark: boolean;
  changeTheme: (value: boolean) => void;
  changeLanguage: (lang: Lang) => void;
  openMenu: () => void;
}) {
  const { t } = useLanguage();
  return (
    <header className="masthead">
      <div className="header-shell">
        <Brand />
        <nav className="desktop-nav" aria-label={t("menu")}>
          {navigation.map(({ to, label }) => (
            <Link key={to} to={to} activeOptions={{ exact: to === "/" }}>
              {t(label)}
            </Link>
          ))}
        </nav>
        <div className="nav-actions">
          <Preferences
            dark={dark}
            changeTheme={changeTheme}
            changeLanguage={changeLanguage}
          />
          <PortalLink />
          <button
            className="mobile-menu"
            type="button"
            aria-label={t("menu")}
            onClick={openMenu}
          >
            <Menu size={23} />
          </button>
        </div>
      </div>
    </header>
  );
}

export function Preferences({
  dark,
  changeTheme,
  changeLanguage,
}: Omit<Parameters<typeof Header>[0], "openMenu">) {
  const { t, lang } = useLanguage();
  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          className="language-toggle"
          aria-label={t("language") + " · " + languages[lang]}
        >
          <Globe2 size={17} />
          <span className="lang-full">{languages[lang]}</span>
          <span className="lang-short">
            {lang === "zh" ? "中文" : lang.toUpperCase()}
          </span>
          <ChevronDown size={14} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {menuLanguages.map((code) => (
            <DropdownMenuItem
              key={code}
              lang={code}
              onSelect={() => changeLanguage(code)}
            >
              {languages[code]}{" "}
              {code === lang && <Check size={16} aria-hidden="true" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <div
        className="themes"
        role="group"
        aria-label={t("light") + " / " + t("dark")}
      >
        <button
          type="button"
          aria-label={t("light")}
          aria-pressed={!dark}
          onClick={() => changeTheme(false)}
        >
          <Sun size={18} />
        </button>
        <button
          type="button"
          aria-label={t("dark")}
          aria-pressed={dark}
          onClick={() => changeTheme(true)}
        >
          <Moon size={18} />
        </button>
      </div>
    </>
  );
}

export function ContactDetails({ compact = false }: { compact?: boolean }) {
  return (
    <div className="contact-lines">
      <span>
        <MapPin size={16} aria-hidden="true" />
        {publicContacts.address}
      </span>
      <span dir="ltr">
        <Phone size={16} aria-hidden="true" />
        {publicContacts.phone}
        {!compact && (
          <>
            <br />
            {publicContacts.supportPhone}
          </>
        )}
      </span>
      <span>
        <Mail size={16} aria-hidden="true" />
        {publicContacts.email}
        {!compact && (
          <>
            <br />
            {publicContacts.support}
          </>
        )}
      </span>
    </div>
  );
}

export function MapCard() {
  const { t } = useLanguage();
  return (
    <div className="map-card">
      <iframe
        title={t("mapLabel")}
        src={map.embed}
        loading="lazy"
        referrerPolicy="no-referrer"
      />
      <a href={map.url} target="_blank" rel="noopener noreferrer">
        {t("mapLabel")}
        <ArrowUpRight size={16} />
      </a>
    </div>
  );
}

export function TelegramLink({ compact = false }: { compact?: boolean }) {
  const { t } = useLanguage();
  return (
    <a
      className="telegram-link"
      href={publicContacts.telegramChat}
      target="_blank"
      rel="noopener noreferrer"
    >
      <Send size={compact ? 16 : 20} aria-hidden="true" />
      <span>
        <strong>{t("telegramChat")}</strong>
      </span>
      {!compact && <ArrowUpRight size={17} aria-hidden="true" />}
      <span className="sr-only">{t("newTab")}</span>
    </a>
  );
}

function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="footer">
      <div className="frame">
        <div className="footer-grid">
          <div>
            <Brand />
            <p>{t("footer")}</p>
          </div>
          <nav aria-label={t("menu")}>
            {navigation.slice(1).map(({ to, label }) => (
              <Link key={to} to={to}>
                {t(label)}
              </Link>
            ))}
          </nav>
          <address>
            <strong>{t("contact")}</strong>
            <ContactDetails compact />
            <Link to="/contact">{t("contactForm")}</Link>
            <TelegramLink compact />
          </address>
          <MapCard />
        </div>
        <div className="footer-legal">
          <span>
            © {new Date().getUTCFullYear()} {brand}
          </span>
          <Link to="/privacy">{t("privacy")}</Link>
          <Link to="/legal">{t("legal")}</Link>
          <Link to="/accessibility">{t("access")}</Link>
        </div>
      </div>
    </footer>
  );
}

export function SiteShell() {
  const [language, setLanguage] = useState<Lang>("en");
  const [dark, setDark] = useState(false);
  const [panel, setPanel] = useState<"menu" | "contact" | null>(null);
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const pathname = useLocation({ select: (location) => location.pathname });
  const portal = pathname === "/portal";
  const home = pathname === "/" || pathname === "/en";

  useEffect(() => {
    try {
      const language = localStorage.getItem("arven.lang");
      if (language && menuLanguages.includes(language as Lang))
        setLanguage(language as Lang);
    } catch {
      /* browser storage is optional */
    }
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === "zh" ? "zh-Hans" : language;
  }, [language]);

  function remember(key: string, value: string) {
    try {
      localStorage.setItem("arven." + key, value);
    } catch {
      /* browser storage is optional */
    }
  }

  return (
    <Language.Provider value={language}>
      <ShellContent
        dark={dark}
        portal={portal}
        home={home}
        panel={panel}
        openPanel={(next) => {
          if (next) setTrigger(document.activeElement as HTMLElement | null);
          setPanel(next);
        }}
        trigger={trigger}
        changeLanguage={(value) => {
          setLanguage(value);
          remember("lang", value);
        }}
        changeTheme={(value) => {
          setDark(value);
          document.documentElement.classList.toggle("dark", value);
          remember("mode", value ? "dark" : "light");
        }}
      />
    </Language.Provider>
  );
}

type ShellProps = Parameters<typeof Header>[0] & {
  portal: boolean;
  home: boolean;
  panel: "menu" | "contact" | null;
  openPanel: (value: "menu" | "contact" | null) => void;
  trigger: HTMLElement | null;
};
function ShellContent({
  portal,
  home,
  panel,
  openPanel,
  trigger,
  ...header
}: Omit<ShellProps, "openMenu">) {
  const { t } = useLanguage();
  const workspace = useLocation({
    select: (location) => location.pathname.startsWith("/app/"),
  });
  if (workspace)
    return (
      <WorkspacePreferences.Provider value={<Preferences {...header} />}>
        <Outlet />
      </WorkspacePreferences.Provider>
    );
  return (
    <SiteControls.Provider
      value={{ dark: header.dark, contact: () => openPanel("contact") }}
    >
      <a className="skip" href="#main">
        {t("skip")}
      </a>
      {portal ? (
        <div className="portal-tools">
          <Preferences {...header} />
        </div>
      ) : (
        <Header {...header} openMenu={() => openPanel("menu")} />
      )}
      <main id="main">
        <Outlet />
      </main>
      {!portal && !home && <Footer />}
      {!portal && !home && (
        <button
          className="contact-float"
          type="button"
          aria-label={t("center")}
          onClick={() => openPanel("contact")}
        >
          <MessageCircle size={23} />
        </button>
      )}
      <Dialog
        open={panel !== null}
        onOpenChange={(show) => {
          if (!show) openPanel(null);
        }}
      >
        {panel && (
          <DialogContent
            className={panel === "menu" ? "drawer" : "contact-dialog"}
            closeLabel={t("close")}
            onCloseAutoFocus={(event) => {
              if (trigger?.isConnected) {
                event.preventDefault();
                trigger.focus({ preventScroll: true });
              }
            }}
          >
            <DialogTitle>{t(panel === "menu" ? "menu" : "center")}</DialogTitle>
            <DialogDescription className="sr-only">
              {t(panel === "menu" ? "menu" : "contactIntro")}
            </DialogDescription>
            {panel === "menu" ? (
              <nav className="drawer-links" aria-label={t("menu")}>
                {navigation.map(({ to, label }) => (
                  <Link key={to} to={to} onClick={() => openPanel(null)}>
                    {t(label)}
                  </Link>
                ))}
                <PortalLink />
              </nav>
            ) : (
              <div className="channels">
                <Link to="/contact" onClick={() => openPanel(null)}>
                  <MessageCircle size={20} />
                  <span>
                    <strong>{t("contactForm")}</strong>
                    <small>{t("contact")}</small>
                  </span>
                  <ArrowUpRight size={17} />
                </Link>
                <TelegramLink />
              </div>
            )}
          </DialogContent>
        )}
      </Dialog>
    </SiteControls.Provider>
  );
}
