import { AccessForm } from "./AccessForm";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  FolderLock,
  Headphones,
  ShieldCheck,
} from "lucide-react";
import { useLanguage } from "@/lib/content";
import { brand } from "@/lib/site";
import { Brand } from "./Shell";

function DevicePreview() {
  const { t } = useLanguage();
  return (
    <div className="device-preview" aria-hidden="true">
      <div className="device-screen">
        <div className="device-cutout" />
        <div className="device-title">
          <span className="brand-mark" />
          Arven Ridge <span>AR</span>
        </div>
        <div className="device-case">
          <small>ARD / 024</small>
          <strong>{t("caseFile")}</strong>
          <svg viewBox="0 0 200 68" fill="none">
            <defs>
              <linearGradient id="area" x2="0" y2="1">
                <stop stopColor="#f0485e" stopOpacity=".4" />
                <stop offset="1" stopColor="#f0485e" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              stroke="#ffffff24"
              strokeDasharray="3 4"
              d="M0 16H200M0 36H200M0 56H200"
            />
            <path
              d="M0 55L20 42L34 47L54 32L74 43L105 21L133 30L148 23L162 28L188 10V68H0Z"
              fill="url(#area)"
            />
            <path
              d="M0 55L20 42L34 47L54 32L74 43L105 21L133 30L148 23L162 28L188 10"
              stroke="#ff5c6e"
              strokeWidth="2"
            />
            <circle cx="188" cy="10" r="7" fill="#ff5c6e" opacity=".22" />
            <circle cx="188" cy="10" r="3" fill="white" />
          </svg>
        </div>
        <div className="device-row">
          <FolderLock size={16} />
          {t("evidence")}
          <Check size={14} />
        </div>
        <div className="device-row">
          <FileText size={16} />
          {t("report")}
          <Check size={14} />
        </div>
        <span className="device-demo">{t("preview")}</span>
      </div>
    </div>
  );
}

export function PortalPage() {
  const { t } = useLanguage();

  return (
    <div className="access">
      <aside className="access-art">
        <Brand />
        <div className="access-composition">
          <p>{t("portalHeadline")}</p>
          <span className="access-caption">
            <ShieldCheck size={17} />
            {t("portal")} · ARD
          </span>
          <DevicePreview />
        </div>
      </aside>
      <div className="access-panel">
        <div className="access-content">
          <p className="access-kicker">{brand}</p>
          <AccessForm />
          <p className="access-notice" role="note">
            <ShieldCheck size={18} />
            {t("accounts")}
          </p>
          <Link className="access-help" to="/contact">
            <Headphones size={19} />
            {t("supportLabel")}
            <ArrowRight size={16} />
          </Link>
        </div>
        <div className="access-foot">
          <Link to="/">
            <ArrowLeft size={15} />
            {t("home")}
          </Link>
          <span>
            © {new Date().getUTCFullYear()} {brand}
          </span>
        </div>
      </div>
    </div>
  );
}
