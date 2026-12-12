"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Lenis from "lenis";
import type { HomeApp, HomeCategory } from "./types";
import type { Pose, ScreenArt } from "./phone-stage";
import "./phone-story.css";

interface Props {
  heroApps: HomeApp[];
  sectionApps: HomeApp[];
  categories: HomeCategory[];
  totalApps: number;
  installsLabel: string;
  avgRating: number;
  playUrl: string;
  iosUrl: string;
}

/* Poses measured against the Butterly reference, retuned for a tall phone. */
const POSES: Pose[] = [
  { x: 0.5, y: 0.45, h: 0.6, roll: 7, pitch: 6 },
  { x: 0.72, y: 0.55, h: 0.7, roll: 12, pitch: 8 },
  { x: 0.28, y: 0.5, h: 0.7, roll: -6, pitch: -4 },
  { x: 0.7, y: 0.53, h: 0.68, roll: 16, pitch: -10 },
];
const SMALL_POSES: Pose[] = [
  { x: 0.6, y: 0.33, h: 0.34, roll: 7, pitch: 6 },
  { x: 0.66, y: 0.8, h: 0.3, roll: 12, pitch: 8 },
  { x: 0.36, y: 0.8, h: 0.3, roll: -6, pitch: -4 },
  { x: 0.64, y: 0.8, h: 0.3, roll: 16, pitch: -10 },
];

const FLOAT_SLOTS = ["ps-float--a", "ps-float--b", "ps-float--c", "ps-float--d"];
type Platform = "all" | "android" | "ios";

function art(app: HomeApp, shot = 0): ScreenArt {
  return { screen: app.screenshots[shot] ?? app.screenshots[0] ?? app.iconUrl, icon: app.iconUrl, name: app.name };
}

function onPlatform(app: HomeApp, p: Platform) {
  if (p === "all") return true;
  return app.platform === p || app.platform === "both";
}

export function PhoneStory({
  heroApps,
  sectionApps,
  categories,
  totalApps,
  installsLabel,
  avgRating,
  playUrl,
  iosUrl,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<import("./phone-stage").PhoneStage | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const ribbonRef = useRef<SVGTextPathElement>(null);
  const [platform, setPlatform] = useState<Platform>("all");
  const [active, setActive] = useState(0);
  const [booted, setBooted] = useState(false);

  const floats = heroApps.slice(0, 4);
  const thumbs = useMemo(() => heroApps.filter((a) => onPlatform(a, platform)).slice(0, 3), [heroApps, platform]);
  const current = thumbs[Math.min(active, thumbs.length - 1)] ?? heroApps[0];

  // Boot three.js + Lenis once
  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lenis: Lenis | null = null;
    if (!reduced) {
      lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
      lenisRef.current = lenis;
    }
    let ribbonLen = 0;
    let ribbonOff = 0;
    let lastNow = 0;
    const measureRibbon = () => {
      const tp = ribbonRef.current;
      if (!tp) return;
      try {
        ribbonLen = (tp.parentElement as unknown as SVGTextElement).getComputedTextLength() / 5;
      } catch {
        ribbonLen = 0;
      }
    };
    document.fonts?.ready.then(measureRibbon);

    let stage: import("./phone-stage").PhoneStage | null = null;
    let cancelled = false;
    const onResize = () => {
      stage?.resize();
      measureRibbon();
    };
    (async () => {
      const { PhoneStage } = await import("./phone-stage");
      if (cancelled) return;
      try {
        stage = new PhoneStage(canvas, {
          reduced,
          onFrame: (now) => {
            lenis?.raf(now);
            const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0;
            lastNow = now;
            if (!reduced && ribbonLen > 0 && ribbonRef.current) {
              ribbonOff = (ribbonOff - 70 * dt) % ribbonLen;
              ribbonRef.current.setAttribute("startOffset", String(ribbonOff));
            }
          },
        });
      } catch {
        // No WebGL: the page still reads; the phone is simply absent.
        setBooted(true);
        root.classList.add("ps-booted");
        return;
      }
      stageRef.current = stage;
      const anchors = Array.from(root.querySelectorAll<HTMLElement>("[data-pose]"));
      const arts = [art(heroApps[0]), ...sectionApps.slice(0, 3).map((a) => art(a, 1))];
      stage.setAnchors(anchors, POSES, SMALL_POSES, arts);
      const failsafe = new Promise((r) => setTimeout(r, 1800));
      await Promise.race([stage.ready(), failsafe]);
      if (cancelled) return;
      stage.run(() => window.scrollY);
      stage.startIntro();
      setBooted(true);
      root.classList.add("ps-booted");
    })();
    const bootFailsafe = window.setTimeout(() => {
      setBooted(true);
      root.classList.add("ps-booted");
    }, 6000);
    window.addEventListener("resize", onResize);
    const ro = new ResizeObserver(() => stage?.measure());
    ro.observe(document.body);
    return () => {
      cancelled = true;
      window.clearTimeout(bootFailsafe);
      window.removeEventListener("resize", onResize);
      ro.disconnect();
      stage?.dispose();
      lenis?.destroy();
      lenisRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hero screen follows the selected thumbnail
  useEffect(() => {
    if (current) stageRef.current?.setArt(0, art(current));
  }, [current, booted]);

  // Section copy reveals
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const blocks = root.querySelectorAll<HTMLElement>(".ps-copy");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.45 }
    );
    blocks.forEach((b) => io.observe(b));
    return () => io.disconnect();
  }, []);

  // In-page links glide with Lenis
  useEffect(() => {
    const onClick = (ev: MouseEvent) => {
      const a = (ev.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a || !lenisRef.current) return;
      const el = document.querySelector(a.getAttribute("href")!);
      if (!el) return;
      ev.preventDefault();
      lenisRef.current.scrollTo(el as HTMLElement, { duration: 1.6 });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // Drag handle spins the phone
  const dragRef = useRef<{ x: number } | null>(null);
  const onHandleDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX };
  };
  const onHandleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    dragRef.current.x = e.clientX;
    stageRef.current?.drag(dx);
  };
  const onHandleUp = () => {
    dragRef.current = null;
  };
  const onHandleKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") stageRef.current?.nudge(-1);
    if (e.key === "ArrowRight") stageRef.current?.nudge(1);
  };

  const step = (dir: number) => {
    stageRef.current?.nudge(dir);
    if (!thumbs.length) return;
    setActive((i) => (i + dir + thumbs.length) % thumbs.length);
  };

  const [s2, s3, s4] = sectionApps;

  return (
    <div ref={rootRef} className={`ps-root${booted ? " ps-booted" : ""}`}>
      <canvas ref={canvasRef} className="ps-gl" aria-hidden="true" />

      {/* ───────── Hero ───────── */}
      <section className="ps-sec ps-hero" data-pose aria-labelledby="hero-heading">
        <header className="ps-nav ps-ui">
          <a href="/" className="ps-logo" aria-label="iStack home">
            iStack
            <svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true">
              <path d="M2 11 C60 3 120 2 198 6 C140 5 70 7 6 13 Z" fill="currentColor" />
            </svg>
          </a>
          <nav className="ps-nav__mid" aria-label="Main navigation">
            <a href="#shelf" className="ps-pill ps-pill--light">
              All apps
            </a>
            <a href="#jobs" className="ps-pill ps-pill--ink">
              Categories
            </a>
          </nav>
          <div className="ps-nav__end">
            <a href={playUrl} target="_blank" rel="noopener noreferrer" className="ps-pill ps-pill--light ps-pill--caps">
              Google Play
            </a>
            <a href={iosUrl} target="_blank" rel="noopener noreferrer" className="ps-round" aria-label="iStack on the App Store">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="6.5" y="2.5" width="11" height="19" rx="2.6" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M10.5 18.5h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <span className="ps-badge">{totalApps}</span>
            </a>
          </div>
        </header>

        <h1 id="hero-heading" className="ps-vert ps-ui">
          <span>Free apps</span>
          <span>for every day.</span>
        </h1>

        {floats.map((app, i) => (
          <a key={app.id} href={app.href} className={`ps-float ${FLOAT_SLOTS[i]}`} aria-label={`Open ${app.name}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={app.iconUrl} alt="" width={160} height={160} decoding="async" />
          </a>
        ))}

        <svg className="ps-ring ps-ui" viewBox="0 0 900 130" preserveAspectRatio="none" aria-hidden="true">
          <ellipse cx="450" cy="65" rx="447" ry="62" />
        </svg>
        <button
          type="button"
          className="ps-handle ps-ui"
          aria-label="Spin the phone (drag, or use the arrow keys)"
          onPointerDown={onHandleDown}
          onPointerMove={onHandleMove}
          onPointerUp={onHandleUp}
          onPointerCancel={onHandleUp}
          onKeyDown={onHandleKey}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M7.5 5.5 3 10l4.5 4.5zM12.5 5.5 17 10l-4.5 4.5z" fill="currentColor" />
          </svg>
        </button>

        <div className="ps-thumbs ps-ui" role="group" aria-label="Show an app on the phone">
          {thumbs.map((app, i) => (
            <button
              key={app.id}
              type="button"
              className={`ps-thumb${i === Math.min(active, thumbs.length - 1) ? " is-on" : ""}`}
              aria-pressed={i === Math.min(active, thumbs.length - 1)}
              aria-label={`Show ${app.name}`}
              onClick={() => setActive(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={app.iconUrl} alt="" width={80} height={80} decoding="async" />
            </button>
          ))}
        </div>

        <p className="ps-lede ps-ui">
          {totalApps} small, free Android and iPhone tools for photos, documents, fitness and everyday fixes. No account
          needed.
        </p>

        <p className="ps-price ps-ui" aria-label={`${totalApps} apps`}>
          {totalApps}
          <small>apps</small>
        </p>
        <p className="ps-facts ps-ui">
          <span>{avgRating}★</span>
          <span>{installsLabel}</span>
          <span>free</span>
        </p>

        <div className="ps-arrows ps-ui">
          <button type="button" className="ps-arrow" aria-label="Previous app" onClick={() => step(-1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button type="button" className="ps-arrow ps-arrow--solid" aria-label="Next app" onClick={() => step(1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        <div className="ps-chips ps-ui" role="group" aria-label="Platform">
          {(
            [
              ["all", "All"],
              ["android", "Android"],
              ["ios", "iPhone"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`ps-chip${platform === key ? " is-on" : ""}`}
              aria-pressed={platform === key}
              onClick={() => {
                setPlatform(key);
                setActive(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <a href="#shelf" className="ps-cta ps-ui">
          Browse apps
        </a>
      </section>

      {/* ───────── Section 2: categories ───────── */}
      <section id="jobs" className="ps-sec ps-s2" data-pose aria-labelledby="jobs-heading">
        <svg className="ps-ribbon" viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true">
          <path id="ps-ribbon-path" d="M-260 70 C 120 30, 380 210, 760 190 S 1300 40, 1700 70" />
          <text dy="27">
            <textPath ref={ribbonRef} href="#ps-ribbon-path">
              {"free apps for every pocket — ".repeat(5)}
            </textPath>
          </text>
        </svg>
        <div className="ps-copy ps-copy--left">
          <h2 id="jobs-heading">Find the tool by the job.</h2>
          <p>
            Seven shelves, one tap each. Every app does one practical thing, from scanning a document to tuning a
            guitar.
          </p>
          <ul className="ps-cats">
            {categories.map((c) => (
              <li key={c.id}>
                <a href={`/category/${c.slug}/`}>
                  {c.name}
                  <span>{c.count}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        {s2 && <p className="ps-caption">On screen: {s2.name}</p>}
      </section>

      {/* ───────── Section 3: principles ───────── */}
      <section className="ps-sec ps-s3" data-pose aria-labelledby="calm-heading">
        <div className="ps-copy ps-copy--right">
          <h2 id="calm-heading">No account. No clutter.</h2>
          <p>
            Open the app and do the thing. Core features work without signing up, without an onboarding maze and
            without a paywall in the way.
          </p>
          <ul className="ps-points">
            <li>
              <strong>Free to start.</strong> Every app has a clear free path.
            </li>
            <li>
              <strong>Fast to open.</strong> Small builds that launch in a moment.
            </li>
            <li>
              <strong>Made to keep.</strong> Updated in place when the platforms change.
            </li>
          </ul>
          <a href="#screens" className="ps-btn">
            See the screens
          </a>
        </div>
        {s3 && <p className="ps-caption ps-caption--left">On screen: {s3.name}</p>}
        <svg className="ps-wave" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-80 150 C 140 60, 330 40, 560 110 S 980 250, 1180 170 S 1420 40, 1540 80" />
        </svg>
      </section>

      {/* ───────── Section 4: stores ───────── */}
      <section className="ps-sec ps-s4" data-pose aria-labelledby="stores-heading">
        <div className="ps-copy ps-copy--left">
          <h2 id="stores-heading">On Google Play and the App Store.</h2>
          <p>
            {installsLabel} installs and a {avgRating} average rating across both stores. Every listing links back
            here, so you always land on the real app.
          </p>
          <div className="ps-stores">
            <a href={playUrl} target="_blank" rel="noopener noreferrer" className="ps-btn">
              Google Play
            </a>
            <a href={iosUrl} target="_blank" rel="noopener noreferrer" className="ps-btn ps-btn--light">
              App Store
            </a>
          </div>
        </div>
        {s4 && <p className="ps-caption">On screen: {s4.name}</p>}
      </section>
    </div>
  );
}
