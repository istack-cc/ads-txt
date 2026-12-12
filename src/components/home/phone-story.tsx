"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Lenis from "lenis";
import type { HomeApp, HomeCategory } from "./types";
import type { Pose, ScreenArt, StageQuality } from "./phone-stage";
import { preload } from "react-dom";

/* Same values as phone-stage.ts (kept here so this module does not pull three.js into the first bundle). */
const REST_ROLL = 7;
const REST_PITCH = 6;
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

/* Poses: where the phone sits per section (viewport fractions). Tilt is the same everywhere: scrolling moves
   and scales the phone between sections but never rotates it. */
const pose = (x: number, y: number, h: number): Pose => ({ x, y, h, roll: REST_ROLL, pitch: REST_PITCH });
const POSES: Pose[] = [pose(0.5, 0.46, 0.64), pose(0.72, 0.55, 0.7), pose(0.28, 0.5, 0.7), pose(0.7, 0.53, 0.68)];
/* Phones: the hero phone sits right of the vertical headline; in the pinned story it parks under the copy,
   swapping sides each step (y/h are refitted to the copy by fitSmallPoses). */
const SMALL_POSES: Pose[] = [pose(0.6, 0.4, 0.44), pose(0.66, 0.78, 0.3), pose(0.34, 0.78, 0.3), pose(0.66, 0.78, 0.3)];

const SMALL_MQ = "(max-width: 819px) and (max-aspect-ratio: 4/3), (max-aspect-ratio: 4/5)";

/**
 * Phones: sections 2-4 share one pinned frame (.ps-pin). Each step's copy sits at the top of the frame and the
 * phone parks in the room left under it, so the phone never covers text, whatever the copy wraps to.
 * Poses are viewport (canvas, 100lvh) fractions; the frame is 100svh. Also places the grab areas.
 */
function fitSmallPoses(root: HTMLElement, lvh: number): Pose[] {
  const poses = SMALL_POSES.map((p) => ({ ...p }));
  const pin = root.querySelector<HTMLElement>(".ps-pin");
  if (!pin) return poses;
  const frameH = pin.clientHeight || lvh;
  const W = root.clientWidth || window.innerWidth;
  const secs = Array.from(pin.querySelectorAll<HTMLElement>(":scope > .ps-sec"));
  // One size and height for every step, under the tallest copy: the phone only swings from side to side,
  // so it can never pass over any step's text mid-transition.
  let bottom = 0;
  for (const sec of secs) {
    const copy = sec.querySelector<HTMLElement>(".ps-copy");
    if (copy) bottom = Math.max(bottom, copy.getBoundingClientRect().bottom - sec.getBoundingClientRect().top);
  }
  // The phone is the hero of the lower half: it fills the room under the copy and may peek past the bottom
  // edge (up to ~20% of its height) like a product shot, but its top always stays below the text.
  // Its tilted silhouette is ~1.06x the body height; it is about 0.55 as wide as tall.
  const gap = 14;
  const room = Math.max(0, frameH - bottom - gap);
  const h = Math.min(0.48, (0.62 * W) / (0.55 * lvh), Math.max(0.36, room / (0.84 * 1.06 * lvh)));
  const y = (bottom + gap) / lvh + 0.53 * h;
  pin.style.setProperty("--sy", y.toFixed(3));
  pin.style.setProperty("--sh", h.toFixed(3));
  secs.forEach((sec, j) => {
    const p = poses[j + 1];
    if (!p) return;
    p.h = h;
    p.y = y;
    const spin = sec.querySelector<HTMLElement>(".ps-spin");
    spin?.style.setProperty("--sy", y.toFixed(3));
    spin?.style.setProperty("--sh", h.toFixed(3));
  });
  return poses;
}

/**
 * Poster: a render of the 3D phone at its hero pose and rest angle (public/models/phone-hero.webp, 47 KB).
 * It is in the HTML, so the phone shows at first paint; the WebGL canvas cross-fades over it once the model
 * has drawn its first frame. Weak devices and no-WebGL browsers just keep the poster.
 */
const POSTER_SRC = "/models/phone-hero.webp";
const FLOAT_SLOTS = ["ps-float--a", "ps-float--b", "ps-float--c", "ps-float--d"];

function art(app: HomeApp, shot = 0): ScreenArt {
  return { screen: app.screenshots[shot] ?? app.screenshots[0] ?? app.iconUrl, icon: app.iconUrl, name: app.name };
}

type Mode = "pending" | "gl" | "static";

/**
 * Picks 3D or the still picture, and a render budget. Weak = no WebGL2, data saver,
 * or few cores together with little memory (deviceMemory is Chromium-only; unknown counts as fine).
 */
function pickRender(): { mode: "gl" | "static"; quality: StageQuality } {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 600;
  const cores = nav.hardwareConcurrency || 8;
  const quality: StageQuality = {
    // Phones draw at most 1.5x; dynamic resolution in PhoneStage drops further if frames run long.
    dprCap: coarse || smallScreen ? 1.5 : 2,
    // At a 1.5x cap on a 3x screen, MSAA is what keeps the phone's edge clean, so it stays on
    // except on mid/low-end touch devices, where fill rate matters more.
    antialias: !(coarse && cores <= 6),
    envSize: coarse || smallScreen ? 128 : 256,
  };
  let gl2 = false;
  try {
    const c = document.createElement("canvas");
    const ctx = c.getContext("webgl2");
    gl2 = !!ctx;
    ctx?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    gl2 = false;
  }
  const mem = nav.deviceMemory ?? 8;
  const weak = !gl2 || nav.connection?.saveData === true || (cores <= 4 && mem <= 4);
  return { mode: weak ? "static" : "gl", quality };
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
  const [mode, setMode] = useState<Mode>("pending");

  const floats = heroApps.slice(0, 4);

  // The poster downloads with the HTML (React hoists this into <head>). The model and decoder are preloaded by
  // PHONE_PRELOAD_SCRIPT (phone-preload.ts, inlined by page.tsx), only on devices that will actually run the 3D.
  preload(POSTER_SRC, { as: "image", fetchPriority: "high" });

  // One rAF loop for Lenis, the ribbon and the phone; three.js loads after first paint.
  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lenis: Lenis | null = null;
    // Touch-only devices scroll natively (Lenis does not smooth touch anyway); skipping it also avoids its
    // class flips on <html>, which restyle the whole page at the start and end of every swipe.
    const touchOnly = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    if (!reduced && !touchOnly) {
      lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
      lenisRef.current = lenis;
    }
    let ribbonLen = 0;
    let ribbonOff = 0;
    let lastNow = 0;
    let ribbonOn = true;
    let storyOn = true;
    const measureRibbon = () => {
      const tp = ribbonRef.current;
      if (!tp) return;
      try {
        ribbonLen = (tp.parentElement as unknown as SVGTextElement).getComputedTextLength() / 5;
      } catch {
        ribbonLen = 0;
      }
    };
    // ── Phones: pinned story. Sections 2-4 share one sticky frame; scroll picks the active step. ──
    const small = window.matchMedia(SMALL_MQ);
    let isSmall = small.matches;
    const hero = root.querySelector<HTMLElement>(".ps-hero");
    const story = root.querySelector<HTMLElement>(".ps-story");
    const pin = root.querySelector<HTMLElement>(".ps-pin");
    const pinSecs = pin ? Array.from(pin.querySelectorAll<HTMLElement>(":scope > .ps-sec")) : [];
    const steps = Array.from(root.querySelectorAll<HTMLElement>(".ps-step"));
    const heroFade = hero ? Array.from(hero.querySelectorAll<HTMLElement>(".ps-vert, .ps-foot, .ps-float")) : [];
    let storyTop = 0;
    let stepPx = 1;
    let heroH = 1;
    let activeStep = -2;
    let heroOp = -1;
    const measureStory = () => {
      if (!story || steps.length < 2) return;
      storyTop = story.getBoundingClientRect().top + window.scrollY;
      stepPx = Math.max(1, steps[1].offsetTop - steps[0].offsetTop);
      heroH = Math.max(1, hero?.offsetHeight ?? 1);
    };
    const anchorsFor = () =>
      isSmall && steps.length ? [hero!, ...steps] : Array.from(root.querySelectorAll<HTMLElement>("[data-pose]"));
    const setStep = (n: number) => {
      if (n === activeStep || !pin) return;
      activeStep = n;
      pinSecs.forEach((s, i) => {
        s.classList.toggle("is-active", i === n);
        s.classList.toggle("is-past", i < n);
      });
      pin.dataset.step = String(n);
    };
    const clearSmall = () => {
      setStep(-1);
      heroFade.forEach((el) => (el.style.opacity = ""));
      heroOp = -1;
    };
    /* Same timing as PhoneStage.target(): the phone glides between poses over 4-72% of each step and
       is half way at 38%, which is where the copy swaps. Step 0 shows once the frame has (nearly) pinned. */
    const storyFrame = (y: number) => {
      const vh = window.innerHeight;
      const n = y < storyTop - 0.12 * vh ? -1 : Math.min(pinSecs.length - 1, Math.floor((y - storyTop) / stepPx + 0.62));
      setStep(n);
      // Hero copy fades as the hero leaves, so the phone gliding down never crosses live text.
      const op = reduced ? 1 : 1 - Math.min(1, Math.max(0, (y / heroH - 0.06) / 0.34));
      const r = Math.round(op * 50) / 50;
      if (r !== heroOp) {
        heroOp = r;
        heroFade.forEach((el) => (el.style.opacity = r >= 1 ? "" : String(r)));
      }
    };
    measureStory();
    document.fonts?.ready.then(() => {
      measureRibbon();
      measureStory();
    });

    let stage: import("./phone-stage").PhoneStage | null = null;
    let cancelled = false;
    let raf = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      lenis?.raf(now);
      const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0;
      lastNow = now;
      if (!reduced && ribbonOn && ribbonLen > 0 && ribbonRef.current) {
        ribbonOff = (ribbonOff - 70 * dt) % ribbonLen;
        ribbonRef.current.setAttribute("startOffset", String(ribbonOff));
      }
      const y = window.scrollY;
      if (isSmall && storyOn) storyFrame(y);
      if (stage && storyOn) stage.frame(now, y);
    };
    raf = requestAnimationFrame(loop);

    // Pause the phone when the story is off screen or the tab is hidden.
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === root) storyOn = e.isIntersecting;
      }
      if (stage) stage.visible = storyOn && !document.hidden;
      // Paused frames stay on the canvas; once the story has gone, take the phone with it.
      canvas.style.visibility = storyOn ? "" : "hidden";
    });
    io.observe(root);
    // The ribbon only runs while some of it shows: on phones the pinned frame clips it, and a box that merely
    // touches the viewport edge (as it does under the hero) still counts as intersecting at threshold 0.
    const ribbonIo = new IntersectionObserver(
      (entries) => {
        for (const e of entries) ribbonOn = e.isIntersecting && e.intersectionRatio > 0;
      },
      { threshold: [0, 0.02] }
    );
    const ribbonSvg = root.querySelector(".ps-ribbon");
    if (ribbonSvg) ribbonIo.observe(ribbonSvg);
    const onVis = () => {
      if (stage) stage.visible = storyOn && !document.hidden;
    };
    document.addEventListener("visibilitychange", onVis);

    const toStatic = () => {
      stage?.dispose();
      stage = null;
      stageRef.current = null;
      setMode("static");
    };

    // No idle wait or artificial delay: three.js and the model load straight away, the poster covers the gap.
    void (async () => {
      const pick = pickRender();
      if (pick.mode === "static") {
        setMode("static");
        return;
      }
      try {
        const { PhoneStage } = await import("./phone-stage");
        if (cancelled) return;
        stage = new PhoneStage(canvas, {
          reduced,
          quality: pick.quality,
          onSlow: toStatic,
          onFirstFrame: () => setMode("gl"),
        });
      } catch {
        toStatic();
        return;
      }
      stageRef.current = stage;
      const arts = [art(heroApps[0]), ...sectionApps.slice(0, 3).map((a) => art(a, 1))];
      stage.setAnchors(anchorsFor(), POSES, fitSmallPoses(root, canvas.clientHeight || window.innerHeight), arts);
      await stage.ready();
      if (cancelled || !stage) return;
      stage.visible = storyOn && !document.hidden;
      stage.show();
    })();

    let refit = 0;
    const onResize = () => {
      stage?.resize();
      measureRibbon();
      cancelAnimationFrame(refit);
      refit = requestAnimationFrame(() => {
        const was = isSmall;
        isSmall = small.matches;
        if (was && !isSmall) clearSmall();
        measureStory();
        const poses = isSmall ? fitSmallPoses(root, canvas.clientHeight || window.innerHeight) : SMALL_POSES;
        stage?.setAnchors(anchorsFor(), POSES, poses, stage.currentArts());
      });
    };
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(onResize);
    const ro = new ResizeObserver(() => {
      measureStory();
      stage?.measure();
    });
    ro.observe(document.body);
    // Keyboard on phones: focusing a control in a step that is not showing scrolls to that step.
    const onFocusIn = (e: FocusEvent) => {
      if (!isSmall) return;
      const i = pinSecs.findIndex((s) => s.contains(e.target as Node));
      if (i < 0 || i === activeStep) return;
      const y = storyTop + stepPx * (i + 0.6);
      if (lenis) lenis.scrollTo(y, { immediate: true });
      else window.scrollTo(0, y);
    };
    pin?.addEventListener("focusin", onFocusIn);
    // Phones: the vertical headline stands on top of the hero foot, whatever height the foot wraps to.
    const foot = root.querySelector<HTMLElement>(".ps-foot");
    const footRo = new ResizeObserver(() => {
      if (hero && foot) hero.style.setProperty("--foot-h", `${Math.round(foot.offsetHeight)}px`);
    });
    if (foot) footRo.observe(foot);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(refit);
      io.disconnect();
      ribbonIo.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", onResize);
      ro.disconnect();
      footRo.disconnect();
      pin?.removeEventListener("focusin", onFocusIn);
      stage?.dispose();
      lenis?.destroy();
      lenisRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      { threshold: 0.3 }
    );
    blocks.forEach((b) => io.observe(b));
    return () => io.disconnect();
  }, []);

  // In-page links glide with Lenis
  useEffect(() => {
    const onClick = (ev: MouseEvent) => {
      const a = (ev.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      const href = a?.getAttribute("href") ?? "";
      if (!a || href.length < 2 || a.classList.contains("skip-link")) return;
      const el = document.getElementById(href.slice(1));
      if (!el) return;
      if (lenisRef.current) {
        ev.preventDefault();
        lenisRef.current.scrollTo(el as HTMLElement, { duration: 1.6 });
      } else if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        ev.preventDefault();
        el.scrollIntoView({ behavior: "smooth" });
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // Grab the phone itself to spin it. Horizontal drags spin; touch keeps native vertical scrolling (touch-action: pan-y).
  const dragRef = useRef<{ x: number; t: number; id: number } | null>(null);
  const onSpinDown = (e: React.PointerEvent<HTMLElement>) => {
    if (!stageRef.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, t: e.timeStamp, id: e.pointerId };
    stageRef.current.grab(true);
    e.currentTarget.classList.add("is-grabbing");
  };
  const onSpinMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dt = e.timeStamp - d.t;
    d.x = e.clientX;
    d.t = e.timeStamp;
    stageRef.current?.drag(dx, dt);
  };
  const onSpinUp = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    stageRef.current?.grab(false);
    e.currentTarget.classList.remove("is-grabbing");
  };
  const onSpinKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      stageRef.current?.nudge(-1);
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      stageRef.current?.nudge(1);
    }
  };
  const spinProps = {
    onPointerDown: onSpinDown,
    onPointerMove: onSpinMove,
    onPointerUp: onSpinUp,
    onPointerCancel: onSpinUp,
    onLostPointerCapture: onSpinUp,
  };

  const [s2, s3, s4] = sectionApps;

  return (
    <div ref={rootRef} className={`ps-root ps-mode-${mode}`}>
      <canvas ref={canvasRef} className="ps-gl" aria-hidden="true" />

      {/* ───────── Hero ───────── */}
      <section className="ps-sec ps-hero" data-pose aria-labelledby="hero-heading">
        <header className="ps-nav ps-ui">
          <Link href="/" className="ps-logo" aria-label="iStack home">
            iStack
            <svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true">
              <path d="M2 11 C60 3 120 2 198 6 C140 5 70 7 6 13 Z" fill="currentColor" />
            </svg>
          </Link>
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

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="ps-poster"
          src={POSTER_SRC}
          alt=""
          width={700}
          height={1250}
          fetchPriority="high"
          decoding="async"
          aria-hidden="true"
        />

        <button
          type="button"
          className="ps-spin ps-spin--0"
          tabIndex={mode === "gl" ? 0 : -1}
          aria-hidden={mode !== "gl"}
          aria-label="Turn the phone: drag sideways, or use the arrow keys"
          onKeyDown={onSpinKey}
          {...spinProps}
        />

        <div className="ps-foot ps-ui">
          <p className="ps-lede">
            {totalApps} small, free Android and iPhone tools for photos, documents, fitness and everyday fixes. No
            account needed.
          </p>
          <div className="ps-stat">
            <p className="ps-price" aria-label={`${totalApps} apps`}>
              {totalApps}
              <small>apps</small>
            </p>
            <p className="ps-facts">
              <span>{avgRating}★ rating</span>
              <span>{installsLabel} installs</span>
              <span>free</span>
            </p>
          </div>
        </div>
      </section>

      {/* Phones: sections 2-4 share one pinned frame; the markers set where each step starts (display: contents on desktop). */}
      <div className="ps-story">
        <i className="ps-step" style={{ "--i": 0 } as React.CSSProperties} aria-hidden="true" />
        <i className="ps-step" style={{ "--i": 1 } as React.CSSProperties} aria-hidden="true" />
        <i className="ps-step" style={{ "--i": 2 } as React.CSSProperties} aria-hidden="true" />
        <div className="ps-pin">
          {/* Static mode only (weak devices, no WebGL): the poster stands in for the 3D phone and swaps sides. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="ps-pin-poster"
            src={POSTER_SRC}
            alt=""
            width={700}
            height={1250}
            loading="lazy"
            decoding="async"
            aria-hidden="true"
          />
      {/* ───────── Section 2: categories ───────── */}
      <section id="jobs" className="ps-sec ps-s2" data-pose aria-labelledby="jobs-heading">
        <div className="ps-spin ps-spin--1" aria-hidden="true" {...spinProps} />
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
        <div className="ps-spin ps-spin--2" aria-hidden="true" {...spinProps} />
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
        <div className="ps-spin ps-spin--3" aria-hidden="true" {...spinProps} />
        <div className="ps-copy ps-copy--left">
          <h2 id="stores-heading">In both app stores.</h2>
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
      </div>
    </div>
  );
}
