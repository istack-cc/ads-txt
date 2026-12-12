"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Reelmark-style arched screenshot reel, adapted from home/reel-carousel.tsx.
 * 3+ screenshots: an endless, draggable curved row (inertia, slow auto-drift).
 * 1-2 screenshots: the same arch, standing still.
 * Phones: bigger cards (next card peeks at the edge), touch swipe with momentum
 * that snaps to a card, and a calm auto-advance instead of the endless drift.
 * Without JS the cards render as a plain centred, scrollable row.
 */

export type ReelImage = { src: string; alt: string };

const PHONE_QUERY = "(max-width: 820px)";
const DESKTOP_STAGE_UNITS = 440;
const PITCH = 200;
const AUTO_SPEED = 36; // units per second, right -> left
const DRAG_THRESHOLD = 6;
const CORNER = 18;
const LOOP_MIN = 3;
const PHONE_FRAME = 339; // phone stage width in reel units: centre card ~52% of the screen
const PHONE_STAGE_UNITS = 420;
const PHONE_ADVANCE = 3.6; // seconds between auto-advances on phones
const PHONE_PAUSE = 6; // extra idle seconds after the user swipes

function phoneUnit(W: number, H: number) {
  return Math.min(W / PHONE_FRAME, H / PHONE_STAGE_UNITS);
}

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

export function AppReel({ images, label, hint = "drag me" }: { images: ReelImage[]; label: string; hint?: string }) {
  const loop = images.length >= LOOP_MIN;
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [count, setCount] = useState(images.length);

  // Loop needs enough cards to cover the stage plus a margin.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !loop) return;
    const measure = () => {
      const phone = window.matchMedia(PHONE_QUERY).matches;
      const W = stage.clientWidth;
      const u = phone ? phoneUnit(W, stage.clientHeight) : stage.clientHeight / DESKTOP_STAGE_UNITS;
      const need = Math.ceil(W / (PITCH * u)) + 3;
      const n = images.length;
      setCount(Math.max(n, Math.ceil(need / n) * n));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [images.length, loop]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || count === 0) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const phoneMq = window.matchMedia(PHONE_QUERY);

    let W = 0;
    let H = 0;
    let u = 1;
    let offset = 0;
    let velocity = 0;
    let nudge: number | null = null;
    let hover = false;
    let focused = false;
    let dragging = false;
    let pressed = false;
    let moved = false;
    let pointerId = -1;
    let startX = 0;
    let lastX = 0;
    let samples: { x: number; t: number }[] = [];
    let phone = phoneMq.matches;
    let idle = 0;
    let drawn = NaN;

    const draw = () => {
      const P = PITCH * u;
      const L = count * P;
      const c = W / 2;
      // A short still arch curves over its own width, not the whole stage.
      // Phones: a slightly gentler arch so the peeking neighbours stay readable.
      const half = loop
        ? phone
          ? W * 0.575
          : Math.max(1, W / 2 - 14 * u)
        : (count * P) / 2 + 40 * u;
      drawn = offset;
      for (let i = 0; i < count; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const t = loop
          ? ((((i * P + offset + L / 2) % L) + L) % L) - L / 2
          : (i - (count - 1) / 2) * P;
        const X = c + t * (1 + 0.083 * (t / half) ** 2);
        // Phones cap the edge growth so the peeking cards stay inside the band.
        const qMax = phone ? 0.95 : 1.45;
        const d = Math.min(1.45, Math.abs(X - c) / half);
        const w = (176 + 44 * d * d) * u;
        const xl = X - w / 2;
        const xr = X + w / 2;
        if (xr < -40 * u || xl > W + 40 * u) {
          el.style.visibility = "hidden";
          continue;
        }
        const ql = Math.min(qMax, Math.abs(xl - c) / half);
        const qr = Math.min(qMax, Math.abs(xr - c) / half);
        const hl = (312 + 84 * ql ** 2.6) * u;
        const hr = (312 + 84 * qr ** 2.6) * u;
        const hMax = Math.max(hl, hr);
        const cy = H * 0.5 - 10 * Math.min(d, qMax) ** 2 * u;
        const yl = (hMax - hl) / 2;
        const yr = (hMax - hr) / 2;
        el.style.visibility = "";
        el.style.width = `${w}px`;
        el.style.height = `${hMax}px`;
        el.style.transform = `translate3d(${xl}px, ${cy - hMax / 2}px, 0)`;
        el.style.clipPath = `path("${quadPath(
          [
            [0, yl],
            [w, yr],
            [w, hMax - yr],
            [0, hMax - yl],
          ],
          CORNER * u,
        )}")`;
      }
    };

    const measure = () => {
      W = stage.clientWidth;
      H = stage.clientHeight;
      phone = phoneMq.matches;
      u = phone ? phoneUnit(W, H) : H / DESKTOP_STAGE_UNITS;
      // Static arches with few cards: never wider than the stage.
      if (!loop) u = Math.min(u, W / ((count + 0.4) * PITCH * 1.08));
      draw();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    stage.classList.add("ar-ready");

    if (!loop) return () => ro.disconnect();

    let raf = 0;
    let last = 0;
    let onScreen = false;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (!dragging) {
        if (phone && nudge === null && !reduced && !focused) {
          idle += dt;
          if (idle > PHONE_ADVANCE) {
            const P = PITCH * u;
            nudge = Math.round(offset / P) * P - P;
            idle = 0;
          }
        }
        if (nudge !== null) {
          const k = 1 - Math.exp(-dt * (phone ? 6 : 8));
          offset += (nudge - offset) * k;
          if (Math.abs(nudge - offset) < 0.5) {
            offset = nudge;
            nudge = null;
          }
        } else {
          const auto = reduced || hover || focused ? 0 : -AUTO_SPEED * u;
          offset += (auto + velocity) * dt;
          velocity *= Math.pow(0.05, dt);
          if (Math.abs(velocity) < 1) velocity = 0;
        }
      }
      // Nothing moved (phone between advances, or a paused hover): skip the clip-path work.
      if (offset !== drawn) draw();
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
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          onScreen = e.isIntersecting;
          if (onScreen) start();
          else stop();
        }
      },
      { threshold: 0.05 },
    );
    io.observe(stage);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);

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
        nudge = null;
        stage.classList.add("ar-grabbing");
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
        if (phone) {
          // Momentum, then settle on the nearest card (at most two cards per flick).
          const P = PITCH * u;
          const throwBy = Math.max(-2 * P, Math.min(2 * P, velocity / 3));
          nudge = Math.round((offset + throwBy) / P) * P;
          velocity = 0;
          idle = -PHONE_PAUSE;
          if (reduced) {
            offset = nudge;
            nudge = null;
            draw();
          }
        }
      }
      dragging = false;
      stage.classList.remove("ar-grabbing");
    };
    const onEnter = () => (hover = true);
    const onLeave = () => (hover = false);
    const onFocus = () => (focused = true);
    const onBlur = () => (focused = false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const P = PITCH * u;
      const base = nudge ?? offset;
      nudge = Math.round(base / P) * P + (e.key === "ArrowLeft" ? P : -P);
      velocity = 0;
      idle = -PHONE_PAUSE;
      if (reduced) {
        offset = nudge;
        nudge = null;
        draw();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
      }
    };
    const onDragStart = (e: DragEvent) => e.preventDefault();

    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);
    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("focus", onFocus);
    stage.addEventListener("blur", onBlur);
    stage.addEventListener("keydown", onKey);
    stage.addEventListener("click", onClick, true);
    stage.addEventListener("dragstart", onDragStart);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("focus", onFocus);
      stage.removeEventListener("blur", onBlur);
      stage.removeEventListener("keydown", onKey);
      stage.removeEventListener("click", onClick, true);
      stage.removeEventListener("dragstart", onDragStart);
    };
  }, [count, loop]);

  const cards = Array.from({ length: count }, (_, i) => images[i % images.length]);

  return (
    <div className={`ar${loop ? " ar--loop" : " ar--still"}`}>
      <div
        ref={stageRef}
        className="ar-stage"
        role="group"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={loop ? 0 : undefined}
      >
        <div className="ar-track">
          {cards.map((img, i) => {
            const dup = i >= images.length;
            return (
              <div
                key={i}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                className="ar-card"
                aria-hidden={dup || undefined}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- clip-path card, sized every frame */}
                <img
                  className="ar-shot"
                  src={img.src}
                  alt={dup ? "" : img.alt}
                  width={540}
                  height={1080}
                  loading={i < 3 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                />
              </div>
            );
          })}
        </div>
      </div>
      {loop && (
        <div className="ar-note" aria-hidden="true">
          <svg viewBox="0 0 90 70" fill="none">
            <path d="M80 62 C 52 64, 30 50, 24 10" />
            <path d="M12 24 L 24 8 L 36 22" />
          </svg>
          <span>{hint}</span>
        </div>
      )}
    </div>
  );
}
