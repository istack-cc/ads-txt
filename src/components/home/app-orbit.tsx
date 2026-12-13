"use client";

import "./app-orbit.css";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  startTransition,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type CSSProperties,
  type ReactNode,
  type WheelEvent as ReactWheelEvent,
} from "react";
import type { HomeApp, HomeCategory } from "./types";

/* ------------------------------------------------------------------ */
/* constants                                                           */
/* ------------------------------------------------------------------ */

const MAX_ORBIT = 16;
const GRID_FIRST = 16; // grid items rendered with the click; the rest follow a frame later
const TILTS = [-16, 12, -8, 15, -13, 9, -18, 11, -6, 17, -12, 7];
const KEYS = ["x", "y", "z", "rx", "ry", "rz", "s", "o"] as const;
type Key = (typeof KEYS)[number];
type Vec = Record<Key, number>;
const STIFF: Vec = { x: 120, y: 120, z: 140, rx: 160, ry: 160, rz: 120, s: 170, o: 90 };
const DAMP: Vec = { x: 17, y: 17, z: 20, rx: 18, ry: 18, rz: 15, s: 21, o: 19 };
const THROWS = ["Nice throw.", "It always comes back.", "Gravity: optional."];
const RING_N = 720;

interface Body {
  p: Vec;
  v: Vec;
  t: Vec;
  tilt: number;
  seed: number;
  drag: boolean;
  released: boolean;
}

interface Drag {
  i: number;
  id: number;
  sx: number;
  sy: number;
  ox: number;
  oy: number;
  lx: number;
  ly: number;
  lt: number;
  vx: number;
  vy: number;
  moved: boolean;
}

interface Sim {
  bodies: Body[];
  W: number;
  H: number; // base (viewport) height of the stage
  T: number;
  phone: boolean;
  phase: number;
  phaseV: number;
  mx: number;
  my: number;
  px: number;
  py: number;
  pointerIn: boolean;
  hover: number;
  mode: "orbit" | "grid";
  focus: number | null;
  focusY: number;
  orbitSlot: Int16Array;
  nOrbit: number;
  ringX: Float32Array;
  ringY: Float32Array;
  ringL: Float32Array;
  time: number;
  last: number;
  introAt: number;
  running: boolean;
  raf: number;
  tick: ((now: number) => void) | null;
  /** on screen (IntersectionObserver) */
  near: boolean;
  /** coarse pointer: no floor shadows, no sheen writes */
  lite: boolean;
  /** last written style strings per tile, so unchanged tiles cost nothing */
  wT: string[];
  wO: string[];
  wZ: string[];
  wG: string[];
  wS: string[];
  reduced: boolean;
  drag: Drag | null;
  spin: { id: number; lx: number; lt: number; vx: number } | null;
}

const fold = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function vec(v = 0): Vec {
  return { x: v, y: v, z: v, rx: v, ry: v, rz: v, s: v, o: v };
}

/** Highlight the accent-insensitive match of q inside text. */
function mark(text: string, q: string): ReactNode {
  const nq = fold(q.trim());
  if (!nq) return text;
  let folded = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const f = fold(text[i]);
    for (let k = 0; k < f.length; k++) {
      folded += f[k];
      map.push(i);
    }
  }
  const at = folded.indexOf(nq);
  if (at < 0) return text;
  const s = map[at];
  const e = map[at + nq.length - 1] + 1;
  return (
    <>
      {text.slice(0, s)}
      <mark>{text.slice(s, e)}</mark>
      {text.slice(e)}
    </>
  );
}

function platformLabel(p: HomeApp["platform"]) {
  return p === "both" ? "Android & iPhone" : p === "ios" ? "iPhone" : "Android";
}

/* Edge sampling reads pixels back (a synchronous GPU readback in Chrome), ~4 ms a call at 4x CPU throttle.
   Icons load while the page scrolls, so the work is queued and done in idle time, on one shared canvas. */
let edgeCtx: CanvasRenderingContext2D | null | undefined;
const edgeQueue: [HTMLImageElement, HTMLElement][] = [];
let edgeScheduled = false;
function sampleEdge(img: HTMLImageElement, slab: HTMLElement | null) {
  if (!slab) return;
  edgeQueue.push([img, slab]);
  if (edgeScheduled) return;
  edgeScheduled = true;
  const ric = window.requestIdleCallback ?? ((cb: IdleRequestCallback) => window.setTimeout(() => cb({ didTimeout: true, timeRemaining: () => 8 } as IdleDeadline), 200));
  const run = (dl: IdleDeadline) => {
    while (edgeQueue.length && (dl.didTimeout || dl.timeRemaining() > 2)) {
      const [im, sl] = edgeQueue.shift()!;
      sampleEdgeNow(im, sl);
    }
    if (edgeQueue.length) ric(run, { timeout: 2000 });
    else edgeScheduled = false;
  };
  ric(run, { timeout: 2000 });
}

/** Average colour of an icon, darkened, used for the slab edge. Same-origin only. */
function sampleEdgeNow(img: HTMLImageElement, slab: HTMLElement) {
  if (!img.isConnected || !img.complete || !img.naturalWidth) return;
  try {
    const u = new URL(img.currentSrc || img.src, window.location.href);
    if (u.origin !== window.location.origin) return;
    if (edgeCtx === undefined) {
      const c = document.createElement("canvas");
      c.width = c.height = 8;
      edgeCtx = c.getContext("2d", { willReadFrequently: true });
    }
    const ctx = edgeCtx;
    if (!ctx) return;
    ctx.clearRect(0, 0, 8, 8);
    ctx.drawImage(img, 0, 0, 8, 8);
    const d = ctx.getImageData(0, 0, 8, 8).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let k = 0; k < d.length; k += 4) {
      if (d[k + 3] < 128) continue;
      r += d[k]; g += d[k + 1]; b += d[k + 2]; n++;
    }
    if (!n) return;
    const f = 0.58 / n;
    slab.style.setProperty("--ao-edge", `rgb(${Math.round(r * f)}, ${Math.round(g * f)}, ${Math.round(b * f)})`);
  } catch {
    /* tainted or unsupported: keep the neutral edge */
  }
}

function makeSim(n: number): Sim {
  return {
    bodies: Array.from({ length: n }, (_, i) => ({
      p: { ...vec(0), s: 0.15 },
      v: vec(0),
      t: vec(0),
      tilt: TILTS[i % TILTS.length],
      seed: Math.sin(i * 91.7) * 0.5 + 0.5,
      drag: false,
      released: false,
    })),
    W: 1440,
    H: 900,
    T: 108,
    phone: false,
    phase: 0,
    phaseV: 0,
    mx: 0.5,
    my: 0.5,
    px: -9999,
    py: -9999,
    pointerIn: false,
    hover: -1,
    mode: "orbit",
    focus: null,
    focusY: 450,
    orbitSlot: new Int16Array(n).fill(-1),
    nOrbit: 0,
    ringX: new Float32Array(RING_N + 1),
    ringY: new Float32Array(RING_N + 1),
    ringL: new Float32Array(RING_N + 1),
    time: 0,
    last: 0,
    introAt: -1,
    running: false,
    near: false,
    lite: false,
    wT: [],
    wO: [],
    wZ: [],
    wG: [],
    wS: [],
    raf: 0,
    tick: null,
    reduced: false,
    drag: null,
    spin: null,
  };
}

/** Short display name for grid captions: "Blood Pressure Diary: BP Log" -> "Blood Pressure Diary". */
function shortName(name: string) {
  return name.split(/\s[-–—·|]\s|:\s/)[0].trim() || name;
}

/**
 * The little flipping icon in the headline. Its own component, so the 2.6 s flip re-renders only
 * this button (not the 52 tiles + grid), and it only ticks while it is on screen.
 */
function MiniFlip({ apps, entered, onShuffle }: { apps: HomeApp[]; entered: boolean; onShuffle: () => void }) {
  const n = apps.length;
  const ref = useRef<HTMLButtonElement>(null);
  const [mini, setMini] = useState({ n: 0, a: 0, b: Math.min(1, n - 1) });
  useEffect(() => {
    const el = ref.current;
    if (!entered || n < 2 || !el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t = 0;
    const stop = () => {
      window.clearInterval(t);
      t = 0;
    };
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return stop();
      if (t) return;
      t = window.setInterval(() => {
        setMini((m) => {
          const k = m.n + 1;
          const next = k % n;
          return k % 2 === 0 ? { n: k, a: next, b: m.b } : { n: k, a: m.a, b: next };
        });
      }, 2600);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
  }, [entered, n]);
  return (
    <button ref={ref} type="button" className="ao-mini" aria-label="Shuffle the shelf" onClick={onShuffle}>
      <span className="ao-mini-in" style={{ transform: `rotateY(${mini.n * 180}deg)` }}>
        <span className="ao-mini-f">
          <img src={apps[mini.a]?.iconUrl} alt="" width={80} height={80} decoding="async" />
        </span>
        <span className="ao-mini-f ao-mini-b">
          <img src={apps[mini.b]?.iconUrl} alt="" width={80} height={80} decoding="async" />
        </span>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* component                                                           */
/* ------------------------------------------------------------------ */

export function AppOrbit({
  apps,
  categories,
  id,
}: {
  apps: HomeApp[];
  categories: HomeCategory[];
  id?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const titleId = `${id ?? "ao"}-${uid}-title`;
  const listId = `${id ?? "ao"}-${uid}-results`;
  const n = apps.length;

  const [live, setLive] = useState(false);
  const [entered, setEntered] = useState(false);
  const [mouse, setMouse] = useState(false);
  const [mode, setMode] = useState<"orbit" | "grid">("orbit");
  // grid mounts in two steps: the first screenful with the click, the rest a frame later (in a transition)
  const [gridAll, setGridAll] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const [focusY, setFocusY] = useState(0);
  const [baseH, setBaseH] = useState(900);
  const [phone, setPhone] = useState(false);
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [sel, setSel] = useState(0);
  const [toast, setToast] = useState<{ k: number; text: string } | null>(null);

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const tipName = useRef<HTMLSpanElement>(null);
  const tipCat = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const tileRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const slabRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const shadowRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const inView = useRef(false);
  const suppressClick = useRef(false);
  const toastK = useRef(0);

  /** Mutable physics state. Created in the first effect (never during render), read only by effects and handlers. */
  const sim = useRef<Sim | null>(null);
  useEffect(() => {
    if (sim.current === null || sim.current.bodies.length !== n) sim.current = makeSim(n);
  }, [n]);

  /* ---------- filtering ---------- */
  const folded = useMemo(
    () => apps.map((a) => fold(`${a.name} ${a.subtitle} ${a.categoryName}`)),
    [apps],
  );
  const qf = fold(q.trim());
  const matches = useMemo(() => {
    const out: number[] = [];
    apps.forEach((a, i) => {
      if (cat && a.categoryId !== cat) return;
      if (qf && !folded[i].includes(qf)) return;
      out.push(i);
    });
    return out;
  }, [apps, cat, qf, folded]);
  const results = useMemo(() => {
    if (!qf) return [];
    const out: number[] = [];
    for (let i = 0; i < apps.length && out.length < 8; i++) if (folded[i].includes(qf)) out.push(i);
    return out;
  }, [apps, qf, folded]);

  const say = useCallback((text: string) => {
    toastK.current += 1;
    setToast({ k: toastK.current, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 1900);
    return () => window.clearTimeout(t);
  }, [toast]);

  /* ---------- geometry ---------- */
  const buildRing = useCallback(() => {
    const s = sim.current!;
    const { W, H, T, phone: ph } = s;
    if (ph) {
      // Phones: a conveyor in the free bands above and below the copy, turning off screen at the sides,
      // so no tile ever sits on the headline, the text or the chips.
      const sec = sectionRef.current;
      const copy = copyRef.current;
      let cTop = H * 0.3;
      let cBot = H * 0.72;
      if (sec && copy) {
        const sr = sec.getBoundingClientRect();
        const cr = copy.getBoundingClientRect();
        cTop = cr.top - sr.top;
        cBot = cr.bottom - sr.top;
      }
      const yT = Math.max(76 + T * 0.45, (76 + cTop) / 2);
      const yB = Math.min(H - 72 - T * 0.45, (cBot + H - 72) / 2);
      const x0 = -0.75 * T;
      const x1 = W + 0.75 * T;
      const r = Math.max(1, Math.min((yB - yT) / 2, T));
      const pts: [number, number][] = [];
      const arc = (ax: number, ay: number, a0: number) => {
        for (let k = 0; k <= 8; k++) {
          const a = a0 + (k / 8) * (Math.PI / 2);
          pts.push([ax + Math.cos(a) * r, ay + Math.sin(a) * r]);
        }
      };
      pts.push([W / 2, yT]);
      arc(x1 - r, yT + r, -Math.PI / 2);
      arc(x1 - r, yB - r, 0);
      arc(x0 + r, yB - r, Math.PI / 2);
      arc(x0 + r, yT + r, Math.PI);
      pts.push([W / 2, yT]);
      const cum = [0];
      for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      const tot = cum[cum.length - 1];
      let j = 1;
      for (let k = 0; k <= RING_N; k++) {
        const L = (k / RING_N) * tot;
        while (j < cum.length - 1 && cum[j] < L) j++;
        const f = (L - cum[j - 1]) / (cum[j] - cum[j - 1] || 1);
        s.ringX[k] = pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * f;
        s.ringY[k] = pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * f;
        s.ringL[k] = L;
      }
      return;
    }
    const rx = 0.42 * W;
    const ry = 0.4 * H;
    const cx = W / 2;
    const cy = H * 0.5;
    let L = 0;
    for (let k = 0; k <= RING_N; k++) {
      const th = -Math.PI / 2 + (k / RING_N) * Math.PI * 2;
      const c = Math.cos(th);
      const si = Math.sin(th);
      const x = cx + rx * Math.sign(c) * Math.pow(Math.abs(c), 0.5);
      const y = cy + ry * Math.sign(si) * Math.pow(Math.abs(si), 0.5);
      if (k > 0) L += Math.hypot(x - s.ringX[k - 1], y - s.ringY[k - 1]);
      s.ringX[k] = x;
      s.ringY[k] = y;
      s.ringL[k] = L;
    }
  }, []);

  /* ---------- sync React state into the sim ---------- */
  useEffect(() => {
    const s = sim.current!;
    s.orbitSlot.fill(-1);
    const orbit = matches.slice(0, phone ? 12 : MAX_ORBIT);
    orbit.forEach((i, k) => (s.orbitSlot[i] = k));
    s.nOrbit = orbit.length;
  }, [matches, phone]);

  useEffect(() => {
    const s = sim.current!;
    s.focus = focus;
    s.focusY = focusY;
    if (focus !== null) closeRef.current?.focus({ preventScroll: true });
  }, [focus, focusY]);

  const kick = useCallback((amt = 1) => {
    const s = sim.current!;
    if (s.reduced) return;
    s.bodies.forEach((b) => {
      b.v.rz += (Math.random() - 0.5) * 260 * amt;
      b.v.z += (120 + Math.random() * 220) * amt;
      b.v.ry += (Math.random() - 0.5) * 200 * amt;
    });
  }, []);

  const switchMode = useCallback(
    (m: "orbit" | "grid") => {
      setFocus(null);
      if (m === mode) return;
      setMode(m);
      if (m === "grid") {
        requestAnimationFrame(() => requestAnimationFrame(() => startTransition(() => setGridAll(true))));
      } else {
        setGridAll(false);
        kick(1);
        // coming back from a long grid: put the (now one-screen) section back in view
        const sec = sectionRef.current;
        if (sec) {
          const top = sec.getBoundingClientRect().top;
          if (top < -2) window.scrollTo({ top: window.scrollY + top, behavior: "auto" });
        }
      }
    },
    [kick, mode],
  );

  const openFocus = useCallback(
    (i: number) => {
      const sec = sectionRef.current;
      const s = sim.current!;
      if (!sec) return;
      const rect = sec.getBoundingClientRect();
      const vc = window.innerHeight / 2 - rect.top;
      const sh = sec.offsetHeight;
      const fy = Math.max(s.H / 2, Math.min(sh - s.H / 2, vc));
      setFocusY(fy);
      setFocus(i);
      setSearchOpen(false);
      s.bodies[i].v.ry += s.reduced ? 0 : 340;
      s.hover = -1;
      tipRef.current?.classList.remove("ao-on");
    },
    [],
  );

  const closeFocus = useCallback(() => {
    setFocus((cur) => {
      if (cur !== null) {
        const el = tileRefs.current[cur];
        window.setTimeout(() => el?.focus({ preventScroll: true }), 0);
      }
      return null;
    });
    kick(0.5);
  }, [kick]);

  const step = useCallback(
    (dir: number) => {
      setFocus((cur) => {
        if (cur === null) return cur;
        const list = matches.includes(cur) ? matches : apps.map((_, i) => i);
        const k = list.indexOf(cur);
        const next = list[(k + dir + list.length) % list.length];
        const b = sim.current!.bodies[next];
        if (!sim.current!.reduced) b.v.ry += dir * 300;
        return next;
      });
    },
    [matches, apps],
  );

  const shuffle = useCallback(() => {
    const s = sim.current!;
    s.bodies.forEach((b) => {
      b.tilt = (Math.random() * 2 - 1) * 18;
      if (!s.reduced) {
        b.v.rz += (Math.random() - 0.5) * 600;
        b.v.ry += (Math.random() - 0.5) * 700;
        b.v.rx += (Math.random() - 0.5) * 400;
        b.v.y += -260 - Math.random() * 300;
        b.v.z += 200 + Math.random() * 200;
      }
    });
    if (!s.reduced) s.phaseV += 0.035;
    say("Shelf shuffled");
  }, [say]);

  /* ---------- the animation loop ---------- */
  const frame = useCallback((now: number) => {
    const s = sim.current!;
    if (!s.running) {
      s.raf = 0;
      return;
    }
    s.raf = requestAnimationFrame(s.tick!);
    const dt = Math.min(0.033, s.last ? (now - s.last) / 1000 : 0.016);
    s.last = now;
    s.time += dt;
    const { W, H, T, reduced } = s;
    const cx = W / 2;
    const cy = H * 0.5;
    const pmx = s.mx - 0.5;
    const pmy = s.my - 0.5;

    if (!reduced && s.mode === "orbit" && s.focus === null && !s.spin) s.phase += 0.035 * dt;
    s.phase += s.phaseV;
    s.phaseV *= 0.93;
    if (Math.abs(s.phaseV) < 1e-6) s.phaseV = 0;

    const total = s.ringL[RING_N];
    const fs = s.phone ? Math.min(1.9, (0.25 * H) / T) : Math.min(2.6, (0.34 * H) / T);
    const fx = s.phone ? W / 2 : Math.max((T * fs) / 2 + 60, W * 0.3);
    const fyy = s.phone ? s.focusY - H * 0.24 : s.focusY;

    for (let i = 0; i < s.bodies.length; i++) {
      const b = s.bodies[i];
      const t = b.t;
      const depth = 0.6 + b.seed * 0.8;
      const slot = s.orbitSlot[i];

      if (s.introAt >= 0 && !b.released) {
        const k = slot >= 0 ? slot : i;
        if (reduced || s.time - s.introAt > 0.25 + k * 0.05) b.released = true;
      }

      if (s.focus !== null) {
        if (i === s.focus) {
          t.x = fx; t.y = fyy; t.z = 120; t.s = fs; t.o = 1;
          t.rz = 0; t.ry = -12 + pmx * 14; t.rx = pmy * -10;
        } else {
          const ang = Math.atan2(b.p.y - s.focusY, b.p.x - cx || 0.001);
          t.x = cx + Math.cos(ang) * W * 0.62;
          t.y = s.focusY + Math.sin(ang) * H * 0.62;
          t.z = -60; t.s = 0.7; t.o = 0;
          t.rz = b.tilt * 2; t.rx = 0; t.ry = 0;
        }
      } else if (slot >= 0 && b.released) {
        let u = s.phase / (Math.PI * 2) + slot / Math.max(1, s.nOrbit);
        u -= Math.floor(u);
        const L = u * total;
        let lo = 0, hi = RING_N;
        while (lo < hi - 1) {
          const mid = (lo + hi) >> 1;
          if (s.ringL[mid] < L) lo = mid; else hi = mid;
        }
        const seg = s.ringL[hi] - s.ringL[lo] || 1;
        const f = (L - s.ringL[lo]) / seg;
        let x = s.ringX[lo] + (s.ringX[hi] - s.ringX[lo]) * f;
        let y = s.ringY[lo] + (s.ringY[hi] - s.ringY[lo]) * f;
        let sc = 1;
        // top-centre clearance
        const dx = Math.abs(x - cx);
        if (!s.phone && y < cy && dx < 0.2 * W) {
          let w = 1 - dx / (0.2 * W);
          w = w * w * (3 - 2 * w);
          y -= w * (0.02 * H + 0.1 * T);
          sc *= 1 - 0.15 * w;
        }
        if (!reduced) {
          x += pmx * -38 * depth;
          y += pmy * -26 * depth + Math.sin(s.time * 0.7 + i * 1.7) * 5;
        }
        let z = 0;
        let rz = b.tilt + (reduced ? 0 : Math.sin(s.time * 0.5 + i) * 2.5);
        if (s.hover === i) {
          z = 70; sc *= 1.07; rz *= 0.45;
        } else if (s.pointerIn && !reduced) {
          const ddx = x - s.px;
          const ddy = y - s.py;
          const d = Math.hypot(ddx, ddy);
          const R = 1.25 * T;
          if (d < R && d > 0.01) {
            const push = (1 - d / R) * 0.35 * T;
            x += (ddx / d) * push;
            y += (ddy / d) * push;
          }
        }
        t.x = x; t.y = y; t.z = z; t.s = sc; t.o = 1; t.rz = rz;
        t.rx = reduced ? 0 : pmy * -16;
        t.ry = reduced ? 0 : pmx * 22;
        if (s.phone && b.p.o < 0.02 && !b.drag) {
          // Phones: a tile joining the shelf (filter change) appears at its spot instead of crossing the copy.
          b.p.x = x; b.p.y = y; b.v.x = 0; b.v.y = 0;
          if (b.p.s > 0.3) b.p.s = 0.15;
        }
      } else if (slot >= 0 && s.phone) {
        // Phones: wait at the tile's own spot on the conveyor and pop in there, so no tile ever flies
        // across the headline, the text or the chips on its way out.
        let u = s.phase / (Math.PI * 2) + slot / Math.max(1, s.nOrbit);
        u -= Math.floor(u);
        const L = u * total;
        let lo = 0, hi = RING_N;
        while (lo < hi - 1) {
          const mid = (lo + hi) >> 1;
          if (s.ringL[mid] < L) lo = mid; else hi = mid;
        }
        const f = (L - s.ringL[lo]) / (s.ringL[hi] - s.ringL[lo] || 1);
        t.x = s.ringX[lo] + (s.ringX[hi] - s.ringX[lo]) * f;
        t.y = s.ringY[lo] + (s.ringY[hi] - s.ringY[lo]) * f;
        t.z = -40; t.s = 0.15; t.o = 0;
        t.rz = 0; t.rx = 0; t.ry = 0;
        if (!b.released && b.p.o < 0.01) {
          // jump there while invisible instead of gliding from wherever it was
          b.p.x = t.x; b.p.y = t.y; b.v.x = 0; b.v.y = 0;
        }
      } else if (slot >= 0) {
        // waiting for the intro burst: tucked behind the heading
        t.x = cx; t.y = cy - 0.04 * H; t.z = -40; t.s = 0.15; t.o = 0;
        t.rz = 0; t.rx = 0; t.ry = 0;
      } else if (s.phone) {
        // Phones: a tile leaving the shelf shrinks away where it is, so it never falls across the copy.
        t.x = b.p.x; t.y = b.p.y; t.z = 0; t.s = 0.15; t.o = 0;
        t.rz = b.tilt; t.rx = 0; t.ry = 0;
      } else {
        t.x = b.p.x; t.y = H + T * 1.2; t.z = 0; t.s = 0.8; t.o = 0;
        t.rz = b.tilt * 3; t.rx = 30; t.ry = 0;
      }

      if (b.drag && s.drag) {
        t.z = 110; t.s = 1.1; t.o = 1;
        t.rz = b.tilt + s.drag.vx * 2.2;
        t.ry = s.drag.vx * 3;
        t.rx = -s.drag.vy * 3;
      }

      if (reduced) {
        for (const key of KEYS) {
          if (b.drag && (key === "x" || key === "y")) continue;
          b.p[key] = t[key];
          b.v[key] = 0;
        }
      } else {
        const h = dt / 4;
        for (let sub = 0; sub < 4; sub++) {
          for (const key of KEYS) {
            if (b.drag && (key === "x" || key === "y")) continue;
            const a = STIFF[key] * (t[key] - b.p[key]) - DAMP[key] * b.v[key];
            b.v[key] += a * h;
            b.p[key] += b.v[key] * h;
          }
        }
      }

      const el = tileRefs.current[i];
      if (!el) continue;
      const p = b.p;
      const o = Math.max(0, Math.min(1, p.o));
      // write only what changed (each write restyles the tile subtree)
      const tr = `translate3d(${(p.x - T / 2).toFixed(1)}px,${(p.y - T / 2).toFixed(1)}px,${p.z.toFixed(1)}px) rotateZ(${p.rz.toFixed(1)}deg) rotateX(${p.rx.toFixed(1)}deg) rotateY(${p.ry.toFixed(1)}deg) scale(${Math.max(0.01, p.s).toFixed(3)})`;
      if (s.wT[i] !== tr) { s.wT[i] = tr; el.style.transform = tr; }
      const os = o < 0.02 ? "0" : o > 0.995 ? "1" : o.toFixed(2);
      if (s.wO[i] !== os) {
        const was = s.wO[i];
        s.wO[i] = os;
        el.style.opacity = os;
        el.style.visibility = os === "0" ? "hidden" : "visible";
        // An invisible tile still costs ~6 composited 3D layers (slab faces) on every commit; skip its subtree.
        if (os === "0") el.style.contentVisibility = "hidden";
        else if (was === "0") el.style.contentVisibility = "";
      }
      const zs = String(1000 + Math.round(p.z / 4) * 8);
      if (s.wZ[i] !== zs) { s.wZ[i] = zs; el.style.zIndex = zs; }
      if (!s.lite) {
        const gs = `${Math.round(p.ry * 2.4 - p.rx * 1.2 + p.rz * 0.6)}%`;
        if (s.wG[i] !== gs) { s.wG[i] = gs; el.style.setProperty("--ao-gx", gs); }
        const sh = shadowRefs.current[i];
        if (sh) {
          const lift = Math.max(0, Math.min(1, p.z / 160));
          const ss = p.s * (1 + lift * 0.35);
          const so = os === "0" ? 0 : o * (0.75 - lift * 0.5);
          const st = `translate3d(${(p.x - T / 2).toFixed(1)}px,${(p.y + T * 0.42 * p.s + lift * T * 0.3).toFixed(1)}px,0) scale(${ss.toFixed(3)},${(ss * 0.9).toFixed(3)})|${so.toFixed(2)}`;
          if (s.wS[i] !== st) {
            s.wS[i] = st;
            const bar = st.indexOf("|");
            const sop = st.slice(bar + 1);
            sh.style.transform = st.slice(0, bar);
            sh.style.opacity = sop;
            // will-change keeps a layer even at opacity 0: drop hidden shadows from the tree
            const off = sop === "0.00" ? "none" : "";
            if (sh.style.display !== off) sh.style.display = off;
          }
        }
      }
    }
  }, []);

  const startLoop = useCallback(() => {
    const s = sim.current!;
    // grid mode is plain DOM: the 3D stage is hidden and the physics loop stays off
    if (s.running || s.mode === "grid" || !s.near || document.hidden) return;
    s.running = true;
    s.last = 0;
    s.tick = frame;
    s.raf = requestAnimationFrame(frame);
  }, [frame]);

  const stopLoop = useCallback(() => {
    const s = sim.current!;
    s.running = false;
    if (s.raf) cancelAnimationFrame(s.raf);
    s.raf = 0;
  }, []);

  // grid mode: the stage is display:none, so stop the physics loop; orbit: resume it if on screen
  useEffect(() => {
    const s = sim.current!;
    s.mode = mode;
    if (mode === "grid") {
      stopLoop();
      s.hover = -1;
      tipRef.current?.classList.remove("ao-on");
    } else startLoop();
  }, [mode, startLoop, stopLoop]);

  /* ---------- mount: measure, observe, start ---------- */
  useEffect(() => {
    const sec = sectionRef.current;
    if (!sec) return;
    const s = sim.current!;
    s.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.lite = window.matchMedia("(pointer: coarse)").matches;
    if (s.lite) shadowRefs.current.forEach((sh) => sh && (sh.style.display = "none"));

    const measure = () => {
      const W = sec.clientWidth;
      const H = Math.max(720, window.innerHeight);
      const ph = W < 760;
      const T = ph ? Math.min(0.22 * W, 96) : Math.max(84, Math.min(0.075 * W, 140));
      const first = s.ringL[RING_N] === 0 || s.W !== W || s.H !== H || s.T !== T;
      s.W = W; s.H = H; s.T = T; s.phone = ph;
      sec.style.setProperty("--ao-t", `${T}px`);
      setPhone(ph);
      setBaseH(H);
      if (first || ph) buildRing();
    };
    measure();
    document.fonts?.ready.then(() => {
      if (s.phone) buildRing();
    });
    s.bodies.forEach((b) => {
      b.p.x = s.W / 2;
      b.p.y = s.H * 0.48;
    });
    if (s.reduced) {
      s.mode = "grid";
      s.introAt = 0;
    }
    // one-time client facts -> React state (the first paint is the server markup either way)
    const boot = () => {
      setMouse(window.matchMedia("(hover: hover) and (pointer: fine)").matches);
      setLive(true);
      if (s.reduced) {
        setMode("grid");
        setGridAll(true);
        setEntered(true);
      }
    };
    boot();

    const ro = new ResizeObserver(measure);
    ro.observe(sec);
    window.addEventListener("resize", measure);

    // run the loop only while the shelf is on screen and the tab is visible (paused tiles hold their pose)
    const ioRun = new IntersectionObserver(
      ([e]) => {
        s.near = e.isIntersecting;
        inView.current = s.near;
        if (s.near) startLoop();
        else stopLoop();
      },
      { threshold: 0 },
    );
    ioRun.observe(sec);
    // Off screen, the stage's 3D layers would still be layerized and committed with every frame elsewhere on
    // the page (the reel above is animating then); skip rendering them until the shelf is about to show.
    const ioFar = new IntersectionObserver(
      ([e]) => {
        stageRef.current?.classList.toggle("ao-far", !e.isIntersecting);
      },
      { rootMargin: "10% 0px", threshold: 0 },
    );
    ioFar.observe(sec);
    const onVis = () => (document.hidden ? stopLoop() : startLoop());
    document.addEventListener("visibilitychange", onVis);
    const ioIntro = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setEntered(true);
        if (s.introAt < 0) s.introAt = s.time;
        ioIntro.disconnect();
      },
      { threshold: 0.25 },
    );
    ioIntro.observe(sec);

    // edge colours for icons that loaded before hydration
    tileRefs.current.forEach((el, i) => {
      const img = el?.querySelector("img");
      if (img) sampleEdge(img, slabRefs.current[i]);
    });

    return () => {
      ro.disconnect();
      ioRun.disconnect();
      ioFar.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      ioIntro.disconnect();
      window.removeEventListener("resize", measure);
      stopLoop();
    };
  }, [buildRing, startLoop, stopLoop]);

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = sim.current!;
      if (s.focus !== null) {
        if (e.key === "Escape") { e.preventDefault(); closeFocus(); }
        else if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
        return;
      }
      if (e.key === "/" && inView.current) {
        const a = document.activeElement as HTMLElement | null;
        if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable)) return;
        e.preventDefault();
        inputRef.current?.focus({ preventScroll: true });
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeFocus, step]);

  /* ---------- pointer: section ---------- */
  const toLocal = useCallback((e: { clientX: number; clientY: number }) => {
    const r = sectionRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, r };
  }, []);

  const onSectionMove = (e: ReactPointerEvent<HTMLElement>) => {
    const s = sim.current!;
    const { x, y } = toLocal(e);
    s.px = x;
    s.py = y;
    s.mx = Math.max(0, Math.min(1, x / s.W));
    s.my = Math.max(0, Math.min(1, y / s.H));
    s.pointerIn = e.pointerType === "mouse";
    const tip = tipRef.current;
    if (tip && s.hover >= 0) {
      tip.style.left = `${x}px`;
      tip.style.top = `${y}px`;
    }
    // empty-space spin
    const sp = s.spin;
    if (sp && sp.id === e.pointerId) {
      const dx = e.clientX - sp.lx;
      const now = e.timeStamp;
      const dts = Math.max(1, now - sp.lt);
      s.phase += dx * 0.0032;
      sp.vx = sp.vx * 0.5 + (dx / dts) * 16.7 * 0.5;
      sp.lx = e.clientX;
      sp.lt = now;
    }
  };

  const onSectionLeave = () => {
    const s = sim.current!;
    s.pointerIn = false;
    s.px = s.py = -9999;
  };

  const onStageDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const s = sim.current!;
    if (s.focus !== null) {
      closeFocus();
      return;
    }
    if (e.pointerType !== "mouse" || s.mode !== "orbit") return;
    s.spin = { id: e.pointerId, lx: e.clientX, lt: e.timeStamp, vx: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onStageUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = sim.current!;
    if (s.spin && s.spin.id === e.pointerId) {
      s.phaseV += s.spin.vx * 0.0032 * 0.6;
      s.spin = null;
    }
  };

  const onWheel = (e: ReactWheelEvent<HTMLElement>) => {
    const s = sim.current!;
    if (s.mode !== "orbit" || s.focus !== null || s.reduced) return;
    s.phaseV += (e.deltaY + e.deltaX) * 0.00009;
  };

  /* ---------- pointer: tiles ---------- */
  // The 52 tiles are memoised: their handlers only read refs and stable callbacks, so mode,
  // filter and search changes never re-render the 3D stage (this was the bulk of the switch cost).
  const stageTiles = useMemo(() => {
    const onTileDown = (i: number) => (e: ReactPointerEvent<HTMLAnchorElement>) => {
      if (e.button !== 0) return;
      const s = sim.current!;
      const { x, y } = toLocal(e);
      const b = s.bodies[i];
      s.drag = {
        i, id: e.pointerId, sx: e.clientX, sy: e.clientY,
        ox: b.p.x - x, oy: b.p.y - y, lx: x, ly: y, lt: e.timeStamp, vx: 0, vy: 0, moved: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    };

    const onTileMove = (i: number) => (e: ReactPointerEvent<HTMLAnchorElement>) => {
      const s = sim.current!;
      const d = s.drag;
      if (!d || d.i !== i || d.id !== e.pointerId) return;
      const { x, y } = toLocal(e);
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) >= 6) {
        if (s.focus !== null) return; // no throwing in focus view
        d.moved = true;
        s.bodies[i].drag = true;
        s.hover = -1;
        tipRef.current?.classList.remove("ao-on");
      }
      if (!d.moved) return;
      const now = e.timeStamp;
      const k = 16.7 / Math.max(1, now - d.lt);
      d.vx = d.vx * 0.5 + (x - d.lx) * k * 0.5;
      d.vy = d.vy * 0.5 + (y - d.ly) * k * 0.5;
      d.lx = x; d.ly = y; d.lt = now;
      const b = s.bodies[i];
      b.p.x = x + d.ox;
      b.p.y = y + d.oy;
      b.v.x = 0;
      b.v.y = 0;
    };

    const endDrag = (i: number, fling: boolean) => (e: ReactPointerEvent<HTMLAnchorElement>) => {
      const s = sim.current!;
      const d = s.drag;
      if (!d || d.i !== i || d.id !== e.pointerId) return;
      s.drag = null;
      const b = s.bodies[i];
      suppressClick.current = true;
      if (d.moved) {
        b.drag = false;
        if (fling && !s.reduced) {
          b.v.x = d.vx * 60;
          b.v.y = d.vy * 60;
          b.v.rz += d.vx * 40;
          b.v.z += 200;
          if (Math.hypot(d.vx, d.vy) > 2) say(THROWS[Math.floor(Math.random() * THROWS.length)]);
        }
        return;
      }
      if (!fling) return;
      if (s.focus === i) {
        window.location.assign(apps[i].href);
        return;
      }
      openFocus(i);
    };

    const onTileClick = (i: number) => (e: ReactMouseEvent<HTMLAnchorElement>) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      if (suppressClick.current) {
        suppressClick.current = false;
        return;
      }
      // keyboard activation
      if (sim.current!.focus === i) window.location.assign(apps[i].href);
      else openFocus(i);
    };

    const onTileEnter = (i: number) => (e: ReactPointerEvent<HTMLAnchorElement>) => {
      if (e.pointerType !== "mouse") return;
      const s = sim.current!;
      if (s.drag || s.focus !== null) return;
      s.hover = i;
      const tip = tipRef.current;
      if (tip && tipName.current && tipCat.current) {
        tipName.current.textContent = apps[i].name;
        tipCat.current.textContent = apps[i].categoryName;
        const { x, y } = toLocal(e);
        tip.style.left = `${x}px`;
        tip.style.top = `${y}px`;
        tip.classList.add("ao-on");
      }
    };

    const onTileLeave = (i: number) => () => {
      const s = sim.current!;
      if (s.hover === i) s.hover = -1;
      tipRef.current?.classList.remove("ao-on");
    };

    return (
      <>
            {apps.map((a, i) => (
              <span
                key={`s-${a.id}`}
                className="ao-shadow"
                aria-hidden="true"
                ref={(el) => {
                  shadowRefs.current[i] = el;
                }}
              />
            ))}
            {apps.map((a, i) => (
              <a
                key={a.id}
                href={a.href}
                className="ao-tile"
                ref={(el) => {
                  tileRefs.current[i] = el;
                }}
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
                onPointerDown={onTileDown(i)}
                onPointerMove={onTileMove(i)}
                onPointerUp={endDrag(i, true)}
                onPointerCancel={endDrag(i, false)}
                onPointerEnter={onTileEnter(i)}
                onPointerLeave={onTileLeave(i)}
                onClick={onTileClick(i)}
              >
                <span
                  className="ao-slab"
                  aria-hidden="true"
                  ref={(el) => {
                    slabRefs.current[i] = el;
                  }}
                >
                  <span className="ao-layer" />
                  <span className="ao-layer" />
                  <span className="ao-layer" />
                  <span className="ao-layer" />
                  <span className="ao-layer" />
                  <span className="ao-face ao-back" />
                  <span className="ao-face ao-front">
                    <img
                      src={a.iconUrl}
                      alt=""
                      width={160}
                      height={160}
                      decoding="async"
                      loading={i < MAX_ORBIT ? "eager" : "lazy"}
                      draggable={false}
                      onLoad={(e) => sampleEdge(e.currentTarget, slabRefs.current[i])}
                    />
                    <span className="ao-sheen" />
                  </span>
                </span>
                <span className="ao-cap" aria-hidden="true">
                  {a.name}
                </span>
                <span className="ao-sr">
                  {a.name}, {a.categoryName} app
                </span>
              </a>
            ))}
      </>
    );
  }, [apps, openFocus, say, toLocal]);

  /* ---------- search ---------- */
  const pick = (i: number) => {
    if (mode === "grid") window.location.assign(apps[i].href);
    else openFocus(i);
  };

  const onSearchKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSearchOpen(true);
      setSel((v) => Math.min(results.length - 1, v + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((v) => Math.max(0, v - 1));
    } else if (e.key === "Enter") {
      const i = results[sel];
      if (i !== undefined) {
        e.preventDefault();
        inputRef.current?.blur();
        pick(i);
      }
    } else if (e.key === "Escape") {
      if (q) setQ("");
      else inputRef.current?.blur();
      setSearchOpen(false);
    }
  };

  /* ---------- render ---------- */
  const fa = focus !== null ? apps[focus] : null;
  const focusList = focus !== null && matches.includes(focus) ? matches : apps.map((_, i) => i);
  const focusPos = focus !== null ? focusList.indexOf(focus) + 1 : 0;
  const showResults = searchOpen && qf.length > 0;

  const cls = [
    "ao-section",
    live && "ao-live",
    entered && "ao-in",
    mode === "grid" && "ao-grid",
    focus !== null && "ao-focus",
    mouse && "ao-mouse",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section
      id={id}
      ref={sectionRef}
      className={cls}
      aria-labelledby={titleId}
      onPointerMove={onSectionMove}
      onPointerLeave={onSectionLeave}
      onWheel={onWheel}
    >
      <noscript>
        <style>{`.ao-section{height:auto!important}.ao-copy{position:relative!important;left:auto!important;top:auto!important;transform:none!important;margin:0 auto;padding:120px 0 48px}.ao-stage{position:relative!important;display:flex;flex-wrap:wrap;justify-content:center;gap:56px 36px;padding:0 24px 120px;max-width:1200px;margin:0 auto}.ao-tile{position:relative!important;opacity:1!important}.ao-cap{opacity:1!important}.ao-shadow,.ao-mini,.ao-cta,.ao-chips,.ao-search,.ao-seg,.ao-hint{display:none!important}`}</style>
      </noscript>
      <div className="ao-grain" aria-hidden="true" />

      <div
        className="ao-stage"
        ref={stageRef}
        onPointerDown={onStageDown}
        onPointerUp={onStageUp}
        onPointerCancel={onStageUp}
      >
        {stageTiles}
      </div>

      <div className="ao-copy" ref={copyRef} data-mode={mode}>
        <h2 id={titleId} className="ao-h2" aria-label="Every app, one shelf.">
          <span className="ao-line">
            <span className="ao-line-in">
              Every
              {n > 0 && (
                <MiniFlip apps={apps} entered={entered} onShuffle={shuffle} />
              )}
              app,
            </span>
          </span>
          <span className="ao-line">
            <span className="ao-line-in">one shelf.</span>
          </span>
        </h2>
        <p className="ao-sub">
          {mode === "grid"
            ? `All ${n} iStack apps in one place. Filter by job, search, or tap one to open it.`
            : `All ${n} iStack apps. Search, filter by job, or grab one and throw it.`}
        </p>
        <button
          type="button"
          className="ao-cta"
          onClick={() => switchMode(mode === "grid" ? "orbit" : "grid")}
        >
          {mode === "grid" ? "Back to orbit" : "Show as grid"}
          <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <ul className="ao-chips" aria-label="Filter by category">
          {categories.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="ao-chip"
                aria-pressed={cat === c.id}
                onClick={() => {
                  setCat((cur) => (cur === c.id ? null : c.id));
                  if (mode === "orbit") kick(0.6);
                }}
              >
                {c.name}
                <span>{c.count}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {mode === "grid" && (
        <div className="ao-gridwrap">
          <p className="ao-gridcount" aria-live="polite">
            {matches.length === n
              ? `Showing all ${n} apps`
              : `Showing ${matches.length} of ${n} apps`}
          </p>
          {matches.length === 0 ? (
            <p className="ao-gridempty">No apps match{qf ? ` “${q.trim()}”` : ""}. Try another filter.</p>
          ) : (
            <ul className="ao-gridlist" aria-label="All apps">
              {(gridAll ? matches : matches.slice(0, GRID_FIRST)).map((i, k) => {
                const a = apps[i];
                return (
                  <li key={a.id} style={k < 24 ? ({ "--k": k } as CSSProperties) : undefined} className={k < 24 ? "ao-gi-in" : undefined}>
                    <a className="ao-gi" href={a.href} aria-label={`${a.name}, ${a.categoryName}`}>
                      <span className="ao-gi-icon">
                        <img
                          src={a.iconUrl}
                          alt=""
                          width={112}
                          height={112}
                          decoding="async"
                          loading={k < 16 ? "eager" : "lazy"}
                          draggable={false}
                        />
                      </span>
                      <span className="ao-gi-name" aria-hidden="true">{mark(shortName(a.name), q)}</span>
                      <span className="ao-gi-cat" aria-hidden="true">{a.categoryName}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <div className="ao-search" role="search">
        <label className="ao-field">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="ao-sr">Search apps</span>
          <input
            ref={inputRef}
            type="search"
            value={q}
            placeholder={`Search ${n} apps`}
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-expanded={showResults}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={showResults && results[sel] !== undefined ? `${listId}-${sel}` : undefined}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => window.setTimeout(() => setSearchOpen(false), 120)}
            onKeyDown={onSearchKey}
          />
          <kbd className="ao-kbd" aria-hidden="true">/</kbd>
        </label>
        {showResults && (
          <ul className="ao-results" id={listId} role="listbox" aria-label="Matching apps">
            {results.length === 0 ? (
              <li className="ao-empty" role="option" aria-selected="false" aria-disabled="true">
                No apps match “{q.trim()}”…
              </li>
            ) : (
              results.map((i, k) => (
                <li
                  key={apps[i].id}
                  id={`${listId}-${k}`}
                  role="option"
                  aria-selected={k === sel}
                  className="ao-res"
                  onPointerEnter={() => setSel(k)}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    pick(i);
                    inputRef.current?.blur();
                  }}
                >
                  <img src={apps[i].iconUrl} alt="" width={36} height={36} decoding="async" loading="lazy" />
                  <span className="ao-res-t">
                    <b>{mark(apps[i].name, q)}</b>
                    <small>
                      {mark(apps[i].categoryName, q)} · {mark(apps[i].subtitle, q)}
                    </small>
                  </span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>

      <p className="ao-hint" aria-hidden="true">
        Drag to throw · Scroll to spin · Click to open
      </p>
      <div className="ao-seg" role="group" aria-label="Layout">
        <button type="button" aria-pressed={mode === "orbit"} onClick={() => switchMode("orbit")}>
          Orbit
        </button>
        <button type="button" aria-pressed={mode === "grid"} onClick={() => switchMode("grid")}>
          Grid
        </button>
      </div>

      <div className="ao-tip" ref={tipRef} aria-hidden="true">
        <span ref={tipName} />
        <small ref={tipCat} />
      </div>

      {fa && (
        <>
          <button
            ref={closeRef}
            type="button"
            className="ao-round ao-close"
            style={{ top: focusY - baseH / 2 + (phone ? 72 : 24) }}
            aria-label="Close"
            onClick={closeFocus}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
          <div
            key={fa.id}
            className="ao-panel"
            role="region"
            aria-label={`${fa.name} details`}
            style={{ top: phone ? focusY - baseH * 0.06 : focusY }}
          >
            <p className="ao-kicker">
              {fa.categoryName} · {platformLabel(fa.platform)}
            </p>
            <h3 className="ao-name">{fa.name}</h3>
            <p className="ao-desc">{fa.subtitle}</p>
            <dl className="ao-meta">
              {typeof fa.rating === "number" && fa.rating > 0 && (
                <div>
                  <dt>Rating</dt>
                  <dd>{fa.rating.toFixed(1)} ★</dd>
                </div>
              )}
              {fa.installs && !/^0\D*$/.test(fa.installs) && (
                <div>
                  <dt>Installs</dt>
                  <dd>{fa.installs}</dd>
                </div>
              )}
              <div>
                <dt>Platform</dt>
                <dd>{platformLabel(fa.platform)}</dd>
              </div>
            </dl>
            <div className="ao-btns">
              <a className="ao-btn ao-btn-ink" href={fa.href}>
                Open app page
              </a>
              <a className="ao-btn ao-btn-line" href={fa.href}>
                Get it free
              </a>
            </div>
          </div>
          <div className="ao-steps" style={{ top: focusY + baseH / 2 - 70 }}>
            <button type="button" className="ao-round" aria-label="Previous app" onClick={() => step(-1)}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M13 8H3M7 4L3 8l4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <span className="ao-count" aria-live="polite">
              {focusPos} / {focusList.length}
            </span>
            <button type="button" className="ao-round" aria-label="Next app" onClick={() => step(1)}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </>
      )}

      {toast && (
        <div key={toast.k} className="ao-toast" role="status">
          {toast.text}
        </div>
      )}
    </section>
  );
}
