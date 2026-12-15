import { createContext, useContext } from "react";
import en from "./messages/en.json" with { type: "json" };
import de from "./messages/de.json" with { type: "json" };
import zh from "./messages/zh.json" with { type: "json" };
import fr from "./messages/fr.json" with { type: "json" };
import it from "./messages/it.json" with { type: "json" };
import ru from "./messages/ru.json" with { type: "json" };

export const languages = {
  en: "English",
  de: "Deutsch",
  zh: "简体中文",
  fr: "Français",
  it: "Italiano",
  ru: "Русский",
};
export type Lang = keyof typeof languages;
// Чтобы добавить русский язык в меню, добавь 'ru' в конец списка.
export const menuLanguages: Lang[] = ["en", "de", "zh", "fr", "it"];
export const Language = createContext<Lang>("en");
const messages: Record<Lang, typeof en> = { en, de, zh, fr, it, ru };
export type Translate = (key: keyof typeof en) => string;
export const translator =
  (lang: Lang): Translate =>
  (key) =>
    messages[lang][key];

export function useLanguage() {
  const lang = useContext(Language);
  return { lang, t: translator(lang), labels: messages[lang] };
}

export const topics = (t: Translate) => [
  {
    id: "assets",
    title: t("assetTitle"),
    summary: t("assetSummary"),
    detail: t("assetDetail"),
    image: "records",
  },
  {
    id: "tracing",
    title: t("traceTitle"),
    summary: t("traceSummary"),
    detail: t("traceDetail"),
    image: "traces",
  },
  {
    id: "risk",
    title: t("riskTitle"),
    summary: t("riskSummary"),
    detail: t("riskDetail"),
    image: "control",
  },
];

export const groups = (t: Translate) => [
  [t("research"), t("researchText")],
  [t("investigation"), t("investigationText")],
  [t("policy"), t("policyText")],
  [t("law"), t("lawText")],
  [t("identity"), t("identityText")],
  [t("resilience"), t("resilienceText")],
  [t("collaboration"), t("collaborationText")],
];

export const roles = (t: Translate) => [
  [t("analyst"), t("analystText")],
  [t("investigator"), t("investigatorText")],
  [t("specialist"), t("specialistText")],
];
