"use client";

import { useEffect, useRef } from "react";

/**
 * Blur-and-rise reveals for [data-reveal] blocks below the fold.
 * Only blocks that start off screen are hidden (by JS), so content is
 * always visible without JS and nothing above the fold blinks.
 */
export function AppPageMotion() {
  useEffect(() => {
    // Low-end phones get the same choreography without blur (the CSS only uses
    // .ap-lite inside the phone breakpoint, so desktop never changes).
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    if ((nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 3 || nav.connection?.saveData) {
      document.querySelector(".ap")?.classList.add("ap-lite");
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>(".ap [data-reveal]"));
    const vh = window.innerHeight;
    const pending = els.filter((el) => el.getBoundingClientRect().top > vh * 0.92);
    pending.forEach((el) => el.classList.add("ap-rv"));
    const io = new IntersectionObserver(
      (entries) => {
        let n = 0;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.style.setProperty("--rd", `${Math.min(n, 4) * 0.1}s`);
          el.classList.add("ap-rv-in");
          io.unobserve(el);
          n++;
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    pending.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}

/** Cream ribbon band with the app name flowing along it (decorative). */
export function AppRibbon({ phrase, id }: { phrase: string; id: string }) {
  const tpRef = useRef<SVGTextPathElement>(null);
  useEffect(() => {
    const tp = tpRef.current;
    if (!tp || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let len = 0;
    let off = 0;
    let raf = 0;
    let last = 0;
    let visible = false;
    const measure = () => {
      try {
        len = (tp.parentElement as unknown as SVGTextElement).getComputedTextLength() / 6;
      } catch {
        len = 0;
      }
    };
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (len > 0) {
        off = (off - 60 * dt) % len;
        tp.setAttribute("startOffset", off.toFixed(1));
      }
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    });
    const svg = tp.ownerSVGElement;
    if (svg) io.observe(svg);
    if (document.fonts) document.fonts.ready.then(measure);
    else measure();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  const pathId = `${id}-path`;
  return (
    <div className="ap-ribbon" aria-hidden="true">
      <svg viewBox="0 0 1440 240" preserveAspectRatio="xMidYMid slice">
        <path id={pathId} d="M-300 70 C 120 30, 400 210, 780 180 S 1320 40, 1740 90" />
        <text dy="24">
          <textPath ref={tpRef} href={`#${pathId}`}>
            {Array.from({ length: 6 }, () => `${phrase} · `).join("")}
          </textPath>
        </text>
      </svg>
    </div>
  );
}
