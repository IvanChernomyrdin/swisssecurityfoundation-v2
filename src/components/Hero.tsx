import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ArrowUpRight, Crosshair } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/lib/content";
import { route } from "@/lib/climb";
import { useClimb } from "@/lib/useClimb";

const Mountain = import.meta.env.SSR ? null : lazy(() => import("./Mountain"));

class SceneBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Hero({
  dark,
  contact,
}: {
  dark: boolean;
  contact: () => void;
}) {
  const { hero, step, setStep } = useClimb();
  const { t } = useLanguage();
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const loaded = useCallback(() => setReady(true), []);
  const lost = useCallback(() => {
    setEnabled(false);
    setReady(false);
  }, []);

  useEffect(() => {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      setEnabled(Boolean(gl));
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      setEnabled(false);
    }
  }, []);

  const active = route[step];
  return (
    <section ref={hero} className="hero" aria-label={t("route")}>
      <div className="hero-scene" aria-hidden="true">
        <picture className="hero-poster">
          <img src="/assets/matterhorn.webp" alt="" fetchPriority="high" />
        </picture>
        {enabled && Mountain && (
          <div className="hero-webgl" data-ready={ready}>
            <SceneBoundary onError={lost}>
              <Suspense fallback={null}>
                <Mountain
                  step={step}
                  dark={dark}
                  onReady={loaded}
                  onLost={lost}
                />
              </Suspense>
            </SceneBoundary>
          </div>
        )}
      </div>
      <div className="hero-shade" aria-hidden="true" />
      <div className="frame hero-body">
        <div className="hero-copy">
          <div className="hero-index" aria-hidden="true">
            <span /> Arven Ridge Digital
          </div>
          <div aria-live="polite" aria-atomic="true">
            <div className="chapter" key={active.title}>
              <h1>{t(active.title)}</h1>
              <p>{t(active.text)}</p>
            </div>
          </div>
          <div className="hero-actions">
            <button className="hero-contact" type="button" onClick={contact}>
              {t("talk")} <ArrowUpRight size={17} />
            </button>
            <Link
              className="hero-detail"
              to={active.topic ? "/services-membership" : "/about"}
              search={active.topic ? { topic: active.topic } : {}}
              hash={active.topic ? "expertise" : undefined}
            >
              {t("learnMore")} <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
        <div className="ascent-ui" role="group" aria-label={t("route")}>
          <div className="hero-location" aria-hidden="true">
            <Crosshair size={14} /> Matterhorn · 45.9764° N &nbsp; 7.6586° E
          </div>
          {route.map((p, index) => (
            <button
              key={p.title}
              type="button"
              className="ascent-stop"
              aria-current={index === step ? "step" : undefined}
              onClick={() => setStep(index)}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
              {t(p.label)}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
