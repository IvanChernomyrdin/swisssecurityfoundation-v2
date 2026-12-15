import { useEffect, useRef, useState } from "react";
import { route } from "./climb";

export function useClimb() {
  const hero = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const el = hero.current!;
    let total = 0;
    let last = 0;
    let direction = 0;
    let locked = false;
    let startY: number | null = null;
    let dragged = false;

    function move(delta: number) {
      setStep((i) => Math.max(0, Math.min(route.length - 1, i + delta)));
    }

    function fits() {
      return document.documentElement.scrollHeight <= window.innerHeight + 1;
    }

    function atTop() {
      return (
        fits() &&
        window.scrollY < 2 &&
        !document.querySelector('[role="dialog"], [role="menu"]')
      );
    }

    function wheel(e: WheelEvent) {
      if (
        !atTop() ||
        !e.deltaY ||
        e.ctrlKey ||
        Math.abs(e.deltaX) > Math.abs(e.deltaY)
      )
        return;
      const now = performance.now();
      const sign = Math.sign(e.deltaY);
      if (
        now - last > 140 ||
        direction !== sign ||
        (e.deltaMode !== 0 && now - last > 55)
      ) {
        total = 0;
        locked = false;
      }
      last = now;
      direction = sign;
      total += Math.abs(e.deltaY) * (e.deltaMode === 0 ? 1 : 32);
      if (!locked && total >= 48) {
        locked = true;
        move(sign);
      }
    }

    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      dragged = false;
      startY = atTop() ? e.clientY : null;
    }

    function up(e: PointerEvent) {
      if (!e.isPrimary || startY === null) return;
      const dy = startY - e.clientY;
      startY = null;
      if (Math.abs(dy) < 35) return;
      dragged = true;
      move(Math.sign(dy));
    }

    function click(e: MouseEvent) {
      if (!dragged || e.detail === 0) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    }

    function key(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("input, textarea, select, [contenteditable]")
      )
        return;
      if (!atTop() || e.altKey || e.ctrlKey || e.metaKey) return;
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key))
        return;
      e.preventDefault();
      move(e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1);
    }

    function cancel() {
      startY = null;
    }
    function syncTouch() {
      el.toggleAttribute("data-climbing", fits() && window.scrollY < 2);
    }
    syncTouch();
    const observer = new ResizeObserver(syncTouch);
    observer.observe(el);
    window.addEventListener("resize", syncTouch);
    window.addEventListener("scroll", syncTouch, { passive: true });

    el.addEventListener("wheel", wheel, { passive: true });
    window.addEventListener("keydown", key);
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    el.addEventListener("click", click, true);

    return () => {
      window.removeEventListener("scroll", syncTouch);
      observer.disconnect();
      window.removeEventListener("resize", syncTouch);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      el.removeEventListener("click", click, true);
    };
  }, []);

  return { hero, step, setStep };
}
