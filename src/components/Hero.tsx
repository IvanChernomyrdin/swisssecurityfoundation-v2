import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ArrowDown, ArrowUp, ArrowUpRight } from "lucide-react";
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
    <section ref={hero} className="hero" aria-label="Matterhorn">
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
          <Link
            key={active.id}
            className="chapter"
            to={`/${active.id}` as const}
            aria-live="polite"
          >
            <h1>{t(active.title)}</h1>
            <p>{t(active.text)}</p>
            <span className="hero-detail">
              {t("learnMore")} <ArrowUpRight size={17} />
            </span>
          </Link>
          <button className="hero-contact" type="button" onClick={contact}>
            {t("talk")} <ArrowUpRight size={18} />
          </button>
        </div>
        <div className="ascent-ui" role="group" aria-label={t("route")}>
          <button
            type="button"
            aria-label={t("backStage")}
            onClick={() => setStep(step - 1)}
            disabled={step === 0}
          >
            <ArrowUp size={18} />
          </button>
          <div className="ascent-stops">
            {route.map((p, index) => (
              <button
                key={p.id}
                type="button"
                className="ascent-stop"
                aria-label={t(p.title)}
                aria-current={index === step ? "step" : undefined}
                onClick={() => setStep(index)}
              >
                <span />
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label={t("nextStage")}
            onClick={() => setStep(step + 1)}
            disabled={step === route.length - 1}
          >
            <ArrowDown size={18} />
          </button>
        </div>
      </div>
    </section>
  );
}
