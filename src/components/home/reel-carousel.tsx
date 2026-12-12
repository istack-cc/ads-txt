"use client";

import "./reel-carousel.css";
import { useEffect, useId, useRef, useState } from "react";

export interface ReelSlide {
  src: string;
  alt: string;
  href: string;
  appName: string;
  iconUrl: string;
}

const PHONE_QUERY = "(max-width: 820px)";
const DESKTOP_STAGE_UNITS = 440; // stage height in design units (desktop)
const PHONE_STAGE_UNITS = 560; // stage width in design units (phones): a little larger cards than the 640 of the reference
const PITCH = 196; // card pitch in units
const AUTO_SPEED = 50; // units per second, right -> left
const DRAG_THRESHOLD = 6; // px before a press counts as a drag
const CORNER = 15; // card corner radius in units

/** Rounded quad path: tl, tr, br, bl corners, radius r. */
function quadPath(pts: [number, number][], r: number) {
  const n = pts.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const prev = pts[(i + n - 1) % n];
    const next = pts[(i + 1) % n];
    const toPrev = [prev[0] - p[0], prev[1] - p[1]];
    const toNext = [next[0] - p[0], next[1] - p[1]];
    const lp = Math.hypot(toPrev[0], toPrev[1]) || 1;
    const ln = Math.hypot(toNext[0], toNext[1]) || 1;
    const rp = Math.min(r, lp / 2);
    const rn = Math.min(r, ln / 2);
    const a = [p[0] + (toPrev[0] / lp) * rp, p[1] + (toPrev[1] / lp) * rp];
    const b = [p[0] + (toNext[0] / ln) * rn, p[1] + (toNext[1] / ln) * rn];
    d += `${i === 0 ? "M" : "L"}${a[0].toFixed(2)} ${a[1].toFixed(2)}Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
  }
  return d + "Z";
}

export function ReelCarousel({ slides, id }: { slides: ReelSlide[]; id?: string }) {
  const autoId = useId();
  const headingId = `${id ?? "rc"}-${autoId.replace(/:/g, "")}-title`;
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const tagRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [count, setCount] = useState(slides.length);
  const [ready, setReady] = useState(false);

  // Card count: enough to cover the stage plus a loop margin.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || slides.length === 0) return;
    const measure = () => {
      const phone = window.matchMedia(PHONE_QUERY).matches;
      const W = stage.clientWidth;
      const u = phone ? W / PHONE_STAGE_UNITS : stage.clientHeight / DESKTOP_STAGE_UNITS;
      const need = Math.ceil(W / (PITCH * u)) + 3;
      setCount(Math.max(slides.length, need));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [slides.length]);

  // Entrance + animation loop.
  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage || count === 0) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const phoneMq = window.matchMedia(PHONE_QUERY);

    let W = 0;
    let H = 0;
    let u = 1;
    const measure = () => {
      W = stage.clientWidth;
      H = stage.clientHeight;
      u = phoneMq.matches ? W / PHONE_STAGE_UNITS : H / DESKTOP_STAGE_UNITS;
      stage.style.setProperty("--rc-k", `${u}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);

    let offset = 0; // px
    let velocity = 0; // px/s from a fling
    let focusTarget: number | null = null;
    let dragging = false;
    let pressed = false;
    let moved = false;
    let pointerId = -1;
    let startX = 0;
    let lastX = 0;
    let samples: { x: number; t: number }[] = [];
    let focusInside = false;

    const draw = () => {
      const P = PITCH * u;
      const L = count * P;
      const c = W / 2;
      const half = Math.max(1, W / 2 - 14 * u);
      for (let i = 0; i < count; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const t = ((((i * P + offset + L / 2) % L) + L) % L) - L / 2;
        const X = c + t * (1 + 0.083 * (t / half) ** 2);
        const d = Math.abs(X - c) / half;
        const w = (170 + 48 * d * d) * u;
        const xl = X - w / 2;
        const xr = X + w / 2;
        if (xr < -40 * u || xl > W + 40 * u) {
          el.style.visibility = "hidden";
          continue;
        }
        const ql = Math.min(1.45, Math.abs(xl - c) / half);
        const qr = Math.min(1.45, Math.abs(xr - c) / half);
        const hl = (280 + 92 * ql ** 2.6) * u;
        const hr = (280 + 92 * qr ** 2.6) * u;
        const hMax = Math.max(hl, hr);
        const cy = H * 0.51 - 12 * d * d * u;
        const top = cy - hMax / 2;
        const yl = (hMax - hl) / 2;
        const yr = (hMax - hr) / 2;
        const path = quadPath(
          [
            [0, yl],
            [w, yr],
            [w, hMax - yr],
            [0, hMax - yl],
          ],
          CORNER * u,
        );
        el.style.visibility = "";
        el.style.width = `${w}px`;
        el.style.height = `${hMax}px`;
        el.style.transform = `translate3d(${xl}px, ${top}px, 0)`;
        el.style.clipPath = `path("${path}")`;
        const tag = tagRefs.current[i];
        if (tag) tag.style.bottom = `${Math.max(yl, yr) + 12 * u}px`;
      }
    };

    let raf = 0;
    let last = 0;
    let onScreen = false;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (!dragging) {
        if (focusTarget !== null) {
          const k = 1 - Math.exp(-dt * 9);
          offset += (focusTarget - offset) * k;
          if (Math.abs(focusTarget - offset) < 0.5) {
            offset = focusTarget;
            focusTarget = null;
          }
        } else {
          const auto = reduced || focusInside ? 0 : -AUTO_SPEED * u;
          offset += (auto + velocity) * dt;
          velocity *= Math.pow(0.05, dt); // loses ~95% per second
          if (Math.abs(velocity) < 1) velocity = 0;
        }
      }
      draw();
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (raf || !onScreen || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    draw();
    // Next frame: the cards are placed, so the stage can leave its no-JS row layout.
    const readyRaf = requestAnimationFrame(() => setReady(true));

    let entered = false;
    if (!reduced) root.classList.add("rc-armed");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          onScreen = e.isIntersecting;
          if (onScreen) {
            if (!entered) {
              entered = true;
              requestAnimationFrame(() => root.classList.add("rc-in"));
            }
            start();
          } else stop();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(root);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);

    // Dragging.
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pressed = true;
      moved = false;
      dragging = false;
      pointerId = e.pointerId;
      startX = lastX = e.clientX;
      samples = [{ x: e.clientX, t: performance.now() }];
    };
    const onMove = (e: PointerEvent) => {
      if (!pressed || e.pointerId !== pointerId) return;
      if (!dragging && Math.abs(e.clientX - startX) > DRAG_THRESHOLD) {
        dragging = true;
        moved = true;
        velocity = 0;
        focusTarget = null;
        stage.classList.add("rc-grabbing");
        try {
          stage.setPointerCapture(pointerId);
        } catch {}
        lastX = e.clientX;
      }
      if (dragging) {
        offset += e.clientX - lastX;
        lastX = e.clientX;
        const now = performance.now();
        samples.push({ x: e.clientX, t: now });
        while (samples.length > 2 && now - samples[0].t > 100) samples.shift();
        draw();
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!pressed || e.pointerId !== pointerId) return;
      pressed = false;
      if (dragging) {
        const now = performance.now();
        const first = samples[0];
        const dtS = (now - first.t) / 1000;
        velocity = dtS > 0.005 ? (e.clientX - first.x) / dtS : 0;
        velocity = Math.max(-4000, Math.min(4000, velocity));
        if (now - samples[samples.length - 1].t > 80) velocity = 0;
      }
      dragging = false;
      stage.classList.remove("rc-grabbing");
    };
    const onClick = (e: MouseEvent) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
      }
    };
    const onDragStart = (e: DragEvent) => e.preventDefault();

    // Keyboard: centre the focused card.
    const onFocusIn = (e: FocusEvent) => {
      focusInside = true;
      stage.scrollLeft = 0;
      const i = cardRefs.current.indexOf(e.target as HTMLAnchorElement);
      if (i < 0) return;
      const P = PITCH * u;
      const L = count * P;
      let target = -i * P;
      target += Math.round((offset - target) / L) * L;
      velocity = 0;
      if (reduced) {
        offset = target;
        draw();
      } else focusTarget = target;
      start();
    };
    const onFocusOut = (e: FocusEvent) => {
      if (!stage.contains(e.relatedTarget as Node | null)) focusInside = false;
    };
    const onScroll = () => {
      if (stage.scrollLeft !== 0) stage.scrollLeft = 0;
    };

    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);
    stage.addEventListener("click", onClick, true);
    stage.addEventListener("dragstart", onDragStart);
    stage.addEventListener("focusin", onFocusIn);
    stage.addEventListener("focusout", onFocusOut);
    stage.addEventListener("scroll", onScroll);

    return () => {
      stop();
      cancelAnimationFrame(readyRaf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("click", onClick, true);
      stage.removeEventListener("dragstart", onDragStart);
      stage.removeEventListener("focusin", onFocusIn);
      stage.removeEventListener("focusout", onFocusOut);
      stage.removeEventListener("scroll", onScroll);
    };
  }, [count]);

  const cards = slides.length ? Array.from({ length: count }, (_, i) => slides[i % slides.length]) : [];

  return (
    <section ref={rootRef} id={id} className="rc-root" aria-labelledby={headingId}>
      <div className="rc-head">
        <h2 id={headingId} className="rc-title">
          <span className="rc-line">Real screens</span> <span className="rc-line">from real apps.</span>
        </h2>
        <p className="rc-sub">
          Swipe through screenshots from the iStack catalogue. Tap any card to open that app.
        </p>

        <div className="rc-note rc-note--desk" aria-hidden="true">
          <span className="rc-note-text">drag me</span>
          <svg className="rc-note-svg" viewBox="0 0 170 210" fill="none">
            <path
              className="rc-stroke"
              pathLength={1}
              d="M96 6 C 128 34, 134 78, 106 104 C 82 126, 52 116, 60 96 C 68 76, 98 90, 98 118 C 98 150, 76 176, 46 198"
            />
            <path className="rc-stroke rc-stroke--late" pathLength={1} d="M40 178 L 45 199 L 66 194" />
          </svg>
        </div>
      </div>

      <div ref={stageRef} className={`rc-stage${ready ? " rc-ready" : ""}`}>
        <div className="rc-track">
          {cards.map((s, i) => {
            const dup = i >= slides.length;
            return (
              <a
                key={i}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                className="rc-card"
                href={s.href}
                aria-label={`Open ${s.appName}`}
                aria-hidden={dup || undefined}
                tabIndex={dup ? -1 : undefined}
                draggable={false}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="rc-shot"
                  src={s.src}
                  alt={s.alt}
                  width={540}
                  height={968}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
                <span
                  className="rc-tag"
                  ref={(el) => {
                    tagRefs.current[i] = el;
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="rc-icon"
                    src={s.iconUrl}
                    alt=""
                    width={56}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                  />
                  <span className="rc-name">{s.appName}</span>
                </span>
              </a>
            );
          })}
        </div>
      </div>

      <div className="rc-note rc-note--phone" aria-hidden="true">
        <svg className="rc-note-svg" viewBox="0 0 90 70" fill="none">
          <path className="rc-stroke" pathLength={1} d="M80 62 C 52 64, 30 50, 24 10" />
          <path className="rc-stroke rc-stroke--late" pathLength={1} d="M12 24 L 24 8 L 36 22" />
        </svg>
        <span className="rc-note-text">drag me</span>
      </div>
    </section>
  );
}
