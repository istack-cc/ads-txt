"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type ScreensStripProps = {
  images: { src: string; alt: string }[];
  prevLabel?: string;
  nextLabel?: string;
};

/**
 * Native horizontal scroller (scroll-snap, touch + trackpad) with mouse drag
 * and prev/next buttons. Without JS it is still a plain scrollable row.
 */
export function ScreensStrip({
  images,
  prevLabel = "Previous screenshots",
  nextLabel = "Next screenshots",
}: ScreensStripProps) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef({ active: false, moved: false, x: 0, left: 0 });
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({
      start: el.scrollLeft <= 4,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const page = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = ref.current;
    if (!el) return;
    drag.current = { active: true, moved: false, x: e.clientX, left: el.scrollLeft };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    const d = drag.current;
    if (!el || !d.active) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 4) {
      d.moved = true;
      el.setPointerCapture(e.pointerId);
      el.dataset.dragging = "true";
    }
    if (d.moved) el.scrollLeft = d.left - dx;
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    const d = drag.current;
    if (!el || !d.active) return;
    d.active = false;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    delete el.dataset.dragging;
  };

  const showControls = images.length > 1 && !(edges.start && edges.end);

  return (
    <div className="ap-strip">
      <div
        ref={ref}
        className="ap-strip-track"
        tabIndex={0}
        role="region"
        aria-label="Screenshots"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={(e) => {
          if (drag.current.moved) {
            e.preventDefault();
            e.stopPropagation();
            drag.current.moved = false;
          }
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        {images.map((image, index) => (
          <figure key={`${image.src}-${index}`} className="ap-shot">
            <Image
              src={image.src}
              alt={image.alt}
              width={360}
              height={760}
              loading="lazy"
              draggable={false}
              unoptimized
            />
          </figure>
        ))}
      </div>
      {showControls && (
        <div className="ap-wrap ap-strip-controls">
          <button
            type="button"
            className="ap-round"
            onClick={() => page(-1)}
            disabled={edges.start}
            aria-label={prevLabel}
          >
            <ArrowLeft aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ap-round"
            onClick={() => page(1)}
            disabled={edges.end}
            aria-label={nextLabel}
          >
            <ArrowRight aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
