import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/lib/content";
import { brand, map, publicContacts } from "@/lib/site";
import en from "@/lib/policies/en.json";
import de from "@/lib/policies/de.json";
import zh from "@/lib/policies/zh.json";
import fr from "@/lib/policies/fr.json";
import it from "@/lib/policies/it.json";
import ru from "@/lib/policies/ru.json";

const copy = { en, de, zh, fr, it, ru };
const pages = {
  privacy: {
    title: "privacyTitle",
    sections: [
      "intro",
      "controller",
      "data",
      "forms",
      "communications",
      "technical",
      "storage",
      "providers",
      "sources",
      "retention",
      "security",
      "international",
      "rights",
      "updates",
    ],
  },
  legal: {
    title: "legalTitle",
    sections: [
      "organization",
      "scope",
      "responsibility",
      "results",
      "copyright",
      "links",
      "email",
      "law",
    ],
  },
  access: {
    title: "accessTitle",
    sections: [
      "commitment",
      "standards",
      "design",
      "animation",
      "limitations",
      "feedback",
      "improvement",
    ],
  },
} as const;

export function PolicyPage({ kind }: { kind: keyof typeof pages }) {
  const { t, lang } = useLanguage();
  const { title, sections } = pages[kind];
  const text = copy[lang];
  return (
    <>
      <header className="page-title frame policy-header">
        <p className="page-kicker">{brand}</p>
        <h1>{t(title)}</h1>
      </header>
      <div className="page-section frame policy-layout">
        <nav className="policy-contents" aria-label={t("contents")}>
          <p>{t("contents")}</p>
          <ol>
            {sections.map((key, index) => (
              <li key={key}>
                <a href={"#" + key}>
                  <span>{index + 1}.</span> {text[key].title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <article className="policy-copy">
          {sections.map((key, index) => (
            <section id={key} key={key}>
              <h2>
                {index + 1}. {text[key].title}
              </h2>
              <p>{text[key].text}</p>
              {key === "organization" && (
                <address className="policy-address">
                  <strong>{t("demoContacts")}</strong>
                  <span>
                    {brand} · {map.city}
                  </span>
                  <span>{publicContacts.website}</span>
                  <span>{publicContacts.email}</span>
                  <span>{publicContacts.support}</span>
                  <span>{publicContacts.phone}</span>
                </address>
              )}
              {key === "standards" && (
                <a
                  className="text-link"
                  href="https://www.w3.org/TR/WCAG22/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WCAG 2.2 <ArrowUpRight size={16} />
                </a>
              )}
              {(key === "controller" ||
                key === "rights" ||
                key === "organization" ||
                key === "feedback") && (
                <Link to="/contact" className="text-link">
                  {t("contactForm")} <ArrowUpRight size={16} />
                </Link>
              )}
              {key === "copyright" && (
                <details>
                  <summary>{t("terrainCredits")}</summary>
                  <p>
                    swissALTI3D © swisstopo. Mapzen Terrain Tiles · Copernicus
                    EU-DEM · USGS SRTM.
                  </p>
                  <a
                    className="text-link"
                    href="https://registry.opendata.aws/terrain-tiles/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Mapzen Terrain Tiles <ArrowUpRight size={16} />
                  </a>
                </details>
              )}
            </section>
          ))}
          <p className="policy-signature">
            {brand} · {map.city}
          </p>
        </article>
      </div>
    </>
  );
}
