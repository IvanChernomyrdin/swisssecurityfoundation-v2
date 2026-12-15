import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { Trigger } from "@radix-ui/react-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "./ui/dialog";
import { useLanguage } from "@/lib/content";

const people = [
  ["Mara Keller", 1, "investigation"],
  ["Luca Moretti", 2, "traceTitle"],
  ["Mei Lin", 3, "assetTitle"],
  ["Jonas Mensah", 4, "riskTitle"],
  ["Elena Roth", 5, "identity"],
  ["Felix Baumann", 6, "reporting"],
] as const;

function Portrait({ index }: { index: number }) {
  return (
    <span aria-hidden="true" className="portrait">
      <img
        alt=""
        src="/assets/team.webp"
        width="1536"
        height="1024"
        style={{
          left: -(index % 3) * 100 + "%",
          top: -Math.floor(index / 3) * 100 + "%",
          transformOrigin:
            (((index % 3) + 0.5) * 100) / 3 +
            "% " +
            (index < 3 ? 25 : 75) +
            "%",
        }}
      />
    </span>
  );
}

export function People() {
  const { t } = useLanguage();
  const track = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState([1, 3]);
  function move(direction: number) {
    const row = track.current!;
    const stride =
      (row.children[1] as HTMLElement).offsetLeft -
      (row.children[0] as HTMLElement).offsetLeft;
    row.scrollBy({ left: direction * stride });
  }
  useEffect(() => {
    const row = track.current!;
    const update = () => {
      const stride =
        (row.children[1] as HTMLElement).offsetLeft -
        (row.children[0] as HTMLElement).offsetLeft;
      if (!stride) return;
      const first = Math.max(0, Math.round(row.scrollLeft / stride));
      const last = Math.min(
        people.length,
        first + Math.round(row.clientWidth / stride),
      );
      setRange((prev) =>
        prev[0] === first + 1 && prev[1] === last ? prev : [first + 1, last],
      );
    };
    const observer = new ResizeObserver(update);
    observer.observe(row);
    row.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", update);
    };
  }, []);

  return (
    <section className="page-section frame people" aria-label={t("team")}>
      <div className="people-head">
        <h2>{t("meet")}</h2>
        <div className="people-nav">
          <span aria-live="polite">
            {range[0]}
            {range[1] !== range[0] && "–" + range[1]} / {people.length}
          </span>
          <button
            type="button"
            aria-label={t("previous")}
            disabled={range[0] <= 1}
            onClick={() => move(-1)}
          >
            <ArrowLeft size={20} />
          </button>
          <button
            type="button"
            aria-label={t("next")}
            disabled={range[1] >= people.length}
            onClick={() => move(1)}
          >
            <ArrowRight size={20} />
          </button>
        </div>
      </div>
      <div
        className="people-strip"
        ref={track}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          const active = Array.from(e.currentTarget.children).indexOf(
            e.target as Element,
          );
          if (active < 0) return;
          e.preventDefault();
          const next = e.currentTarget.children[
            active + (e.key === "ArrowLeft" ? -1 : 1)
          ] as HTMLElement | undefined;
          next?.focus({ preventScroll: true });
          next?.scrollIntoView({ block: "nearest", inline: "nearest" });
        }}
      >
        {people.map(([name, n, focus], i) => (
          <Dialog key={name}>
            <Trigger
              className="person"
              aria-label={t("profile") + " · " + name + " · " + t(`role${n}`)}
            >
              <Portrait index={i} />
              <strong>
                {name} <ArrowUpRight size={22} />
              </strong>
              <b>{t(`role${n}`)}</b>
              <span>{t(`short${n}`)}</span>
            </Trigger>
            <DialogContent className="person-detail" closeLabel={t("close")}>
              <Portrait index={i} />
              <div>
                <DialogTitle>{name}</DialogTitle>
                <p className="position">{t(`role${n}`)}</p>
                <DialogDescription>{t(`bio${n}`)}</DialogDescription>
                <dl>
                  <dt>{t("focus")}</dt>
                  <dd>{t(focus)}</dd>
                </dl>
              </div>
            </DialogContent>
          </Dialog>
        ))}
      </div>
      <p className="portrait-credit">{t("fiction")}</p>
    </section>
  );
}
