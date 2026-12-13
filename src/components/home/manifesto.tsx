"use client";

import "./manifesto.css";
import { useEffect, useId, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import type { HomeApp } from "./types";

type Tone = "peach" | "sky" | "lilac" | "sun" | "badge";
type Lbl = { text: string; tone: Tone; rot: number; dot?: boolean };
type Tok =
  | { k: "w"; text: string; mute?: boolean }
  | ({ k: "label" } & Lbl)
  | { k: "stack"; items: Lbl[] }
  | { k: "icon"; i: number; size: number; rot: number }
  | { k: "spark"; size: number; rot: number; tone: Tone }
  | { k: "spacer" };

const ICON_COUNT = 8;

/** Spread `n` app icons evenly through the catalogue. */
function pickIcons(apps: HomeApp[], n: number): HomeApp[] {
  const withIcon = apps.filter((a) => a.iconUrl);
  if (withIcon.length <= n) return withIcon;
  const step = withIcon.length / n;
  return Array.from({ length: n }, (_, i) => withIcon[Math.floor(i * step + step / 2)]);
}

function words(s: string, mute = false): Tok[] {
  return s.split(" ").map((text) => ({ k: "w", text, mute }));
}

const v = (o: Record<string, string | number>) => o as CSSProperties;

function Chars({ text, start = 0 }: { text: string; start?: number }) {
  return (
    <>
      {Array.from(text).map((ch, j) => (
        <span key={j} className="mf-c" style={v({ "--i": start + j })}>
          {ch}
        </span>
      ))}
    </>
  );
}

function Label({ l, small }: { l: Lbl; small?: boolean }) {
  return (
    <span
      className={`mf-lbl mf-pop mf-t-${l.tone}${small ? " mf-lbl-s" : ""}`}
      style={v({ "--r": `${l.rot}deg` })}
    >
      {l.text}
      {l.dot && <span className="mf-dot" />}
    </span>
  );
}

function Sparkle({ size, rot, tone }: { size: number; rot: number; tone: Tone }) {
  return (
    <svg
      className={`mf-spark mf-pop mf-f-${tone}`}
      style={v({ "--s": size, "--r": `${rot}deg` })}
      viewBox="0 0 20 20"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M10 0c.8 5.6 3.6 8.6 10 10-6.4 1.4-9.2 4.4-10 10-.8-5.6-3.6-8.6-10-10 6.4-1.4 9.2-4.4 10-10z" />
    </svg>
  );
}

export function Manifesto({
  apps,
  totalApps,
  installsLabel,
  avgRating,
}: {
  apps: HomeApp[];
  totalApps: number;
  installsLabel: string;
  avgRating: number;
}) {
  const headingId = useId();
  const secRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const icons = useMemo(() => pickIcons(apps, ICON_COUNT), [apps]);
  const rating = avgRating.toFixed(1);

  const tokens: Tok[] = [
    { k: "icon", i: 0, size: 1.25, rot: -12 },
    { k: "w", text: "Built" },
    { k: "label", text: "one maker", tone: "peach", rot: -8, dot: true },
    ...words("by one", true),
    ...words("independent studio"),
    { k: "icon", i: 1, size: 1.05, rot: 10 },
    { k: "w", text: "for", mute: true },
    {
      k: "stack",
      items: [
        { text: "Android", tone: "sky", rot: -6 },
        { text: "iPhone", tone: "lilac", rot: 5 },
      ],
    },
    { k: "w", text: "—", mute: true },
    ...words("every app"),
    ...words("opens fast,", true),
    { k: "spark", size: 0.5, rot: 0, tone: "sun" },
    { k: "icon", i: 2, size: 0.85, rot: -8 },
    ...words("asks for"),
    ...words("no account,", true),
    { k: "label", text: "free", tone: "sun", rot: -10 },
    { k: "icon", i: 3, size: 0.95, rot: 7 },
    ...words("stays free,"),
    { k: "w", text: "and", mute: true },
    { k: "icon", i: 4, size: 1.1, rot: -6 },
    ...words("does its"),
    ...words("one job well.", true),
    { k: "spark", size: 0.4, rot: 18, tone: "peach" },
    { k: "icon", i: 5, size: 0.8, rot: 9 },
    { k: "icon", i: 6, size: 1.0, rot: -10 },
    { k: "w", text: String(totalApps) },
    { k: "w", text: "apps,", mute: true },
    { k: "w", text: installsLabel },
    { k: "w", text: "installs", mute: true },
    { k: "label", text: `★ ${rating}`, tone: "badge", rot: 6 },
    { k: "icon", i: 7, size: 0.9, rot: -5 },
    ...words("and counting.", true),
    { k: "spacer" },
  ];

  const srSentence =
    `Built by one independent studio for Android and iPhone: every app opens fast, asks for no account, ` +
    `stays free, and does its one job well. ${totalApps} apps, ${installsLabel} installs, ` +
    `rated ${rating} stars, and counting.`;

  const renderTok = (t: Tok, idx: number): ReactNode => {
    switch (t.k) {
      case "w":
        return (
          <span key={idx} data-mf-item className={`mf-item mf-word${t.mute ? " mf-mute" : ""}`} aria-hidden="true">
            <Chars text={t.text} />
          </span>
        );
      case "label":
        return (
          <span key={idx} data-mf-item className="mf-item mf-sticker" aria-hidden="true">
            <Label l={t} />
          </span>
        );
      case "stack":
        return (
          <span key={idx} data-mf-item className="mf-item mf-sticker mf-stack" aria-hidden="true">
            {t.items.map((l, j) => (
              <Label key={j} l={l} />
            ))}
          </span>
        );
      case "icon": {
        const app = icons[t.i];
        if (!app) return null;
        return (
          <span key={idx} data-mf-item className="mf-item mf-sticker" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="mf-icon mf-pop"
              style={v({ "--s": t.size, "--r": `${t.rot}deg` })}
              src={app.iconUrl}
              alt=""
              width={128}
              height={128}
              loading="lazy"
              decoding="async"
            />
          </span>
        );
      }
      case "spark":
        return (
          <span key={idx} data-mf-item className="mf-item mf-sticker" aria-hidden="true">
            <Sparkle size={t.size} rot={t.rot} tone={t.tone} />
          </span>
        );
      case "spacer":
        return <span key={idx} data-mf-item className="mf-item mf-spacer" aria-hidden="true" />;
    }
  };

  useEffect(() => {
    const sec = secRef.current;
    const track = trackRef.current;
    if (!sec || !track) return;
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mob = window.matchMedia("(max-width: 819px), (max-aspect-ratio: 4/5)");

    let items: HTMLElement[] = [];
    let lefts: number[] = [];
    let tw = 0;
    let next = 0;
    let raf = 0;
    let near = false;
    let lastX = NaN;

    const measure = () => {
      items = Array.from(track.querySelectorAll<HTMLElement>(":scope > [data-mf-item]"));
      lefts = items.map((el) => el.offsetLeft);
      tw = track.offsetWidth;
      lastX = NaN;
      if (next > items.length) next = items.length;
    };

    const tick = () => {
      raf = 0;
      if (rm.matches) return;
      const W = window.innerWidth;
      const H = window.innerHeight;
      const r = sec.getBoundingClientRect();
      const span = r.height - H;
      // short hold at both ends so the intro and the last words get a beat
      const p = span > 0 ? Math.min(1, Math.max(0, (-r.top / span - 0.04) / 0.92)) : 0;
      const m = mob.matches;
      const x0 = W * (m ? 0.08 : 0.06);
      const x1 = Math.min(x0, -(tw - W * 0.9));
      const x = x0 + (x1 - x0) * p;
      if (!(Math.abs(x - lastX) < 0.1)) {
        track.style.transform = `translate3d(${x.toFixed(1)}px,-50%,0)`;
        lastX = x;
      }
      if (r.top < H * 0.2) {
        const lim = W * (m ? 0.92 : 0.86);
        while (next < items.length && x + lefts[next] < lim) {
          items[next].classList.add("is-in");
          next++;
        }
      }
      if (near) raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (!raf && near && !rm.matches && !mob.matches) raf = requestAnimationFrame(tick);
    };

    // Phones: the line wraps (see manifesto.css), so nothing moves sideways; each item rises in as it scrolls
    // into view, row by row, with its characters staggered as on desktop.
    let flowIo: IntersectionObserver | null = null;
    const stopFlow = () => {
      flowIo?.disconnect();
      flowIo = null;
    };
    const startFlow = () => {
      stopFlow();
      const els = Array.from(track.querySelectorAll<HTMLElement>(":scope > [data-mf-item]"));
      flowIo = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            e.target.classList.add("is-in");
            flowIo?.unobserve(e.target);
          }
        },
        { rootMargin: "0px 0px -14% 0px" },
      );
      els.forEach((el) => {
        if (!el.classList.contains("is-in")) flowIo!.observe(el);
      });
    };

    const applyMode = () => {
      if (rm.matches) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        stopFlow();
        sec.classList.remove("is-armed");
        track.style.transform = "";
      } else if (mob.matches) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        track.style.transform = "";
        sec.classList.add("is-armed");
        startFlow();
      } else {
        stopFlow();
        sec.classList.add("is-armed");
        measure();
        start();
      }
    };

    const io = new IntersectionObserver(
      ([e]) => {
        near = e.isIntersecting;
        start();
      },
      { rootMargin: "50% 0px 50% 0px" },
    );
    const ro = new ResizeObserver(() => {
      measure();
      start();
    });
    const onResize = () => {
      lastX = NaN;
      start();
    };

    applyMode();
    io.observe(sec);
    ro.observe(track);
    window.addEventListener("resize", onResize);
    rm.addEventListener("change", applyMode);
    mob.addEventListener("change", applyMode);
    document.fonts?.ready.then(() => measure());

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("resize", onResize);
      rm.removeEventListener("change", applyMode);
      mob.removeEventListener("change", applyMode);
      stopFlow();
    };
  }, []);

  let ci = 0;
  const row = (parts: { text: string; mute?: boolean }[]) =>
    parts.map((p, j) => {
      const s = ci;
      ci += p.text.length;
      return (
        <span key={j} className={`mf-iw${p.mute ? " mf-mute" : ""}`}>
          <Chars text={p.text} start={s} />
        </span>
      );
    });

  return (
    <section ref={secRef} className="mf" aria-labelledby={headingId}>
      <div className="mf-stage">
        <div ref={trackRef} className="mf-track">
          <h2 id={headingId} data-mf-item className="mf-item mf-intro">
            <span className="mf-sr">Small apps that do one job well.</span>
            <span className="mf-rows" aria-hidden="true">
              <span className="mf-row">{row([{ text: "Small" }, { text: "apps" }])}</span>
              <span className="mf-row">
                {row([{ text: "that" }, { text: "do" }, { text: "one" }, { text: "job" }, { text: "well.", mute: true }])}
              </span>
              <span className="mf-intro-l mf-intro-l1">
                <Label l={{ text: "iStack studio", tone: "peach", rot: -6 }} small />
              </span>
              <span className="mf-intro-l mf-intro-l2">
                <Label l={{ text: `${totalApps} apps`, tone: "badge", rot: -4 }} small />
              </span>
              <span className="mf-intro-l mf-intro-l3">
                <Label l={{ text: "one job each", tone: "lilac", rot: 4 }} small />
              </span>
            </span>
          </h2>
          <p className="mf-sr">{srSentence}</p>
          {tokens.map(renderTok)}
        </div>
      </div>
    </section>
  );
}
