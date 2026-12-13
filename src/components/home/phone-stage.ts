import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/** Screen-space pose: x/y = phone centre as a viewport fraction, h = height as a fraction of viewport height, roll/pitch in degrees. */
export interface Pose {
  x: number;
  y: number;
  h: number;
  roll: number;
  pitch: number;
}

/** Render quality picked by the caller from the device (see phone-story.tsx). */
export interface StageQuality {
  /** Upper bound for devicePixelRatio. */
  dprCap: number;
  /** MSAA on the default framebuffer. Off on dense phone screens, where it is costly and barely visible. */
  antialias: boolean;
  /** PMREM cube size for the studio reflections (256 is three's default). */
  envSize: number;
}

export interface ScreenArt {
  screen: string;
  icon: string;
  name: string;
}

const BODY_W = 0.803;
const BODY_H = 1.6;
const SCREEN_W = 0.68;
const SCREEN_H = 1.491;
const FOV = 26;
/** Rest angle (radians about Y): a 3/4 view of the screen. public/models/phone-hero.webp is rendered at this angle. */
export const REST_YAW = -0.42;
/** Fixed tilt shared by every pose; scrolling never rotates the phone. */
export const REST_ROLL = 7;
export const REST_PITCH = 6;
const CAM_Z = 10;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();
function loadImage(src: string) {
  let p = imageCache.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
    imageCache.set(src, p);
  }
  return p;
}

function displayFont() {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-display-face").trim();
  return v || "system-ui, sans-serif";
}

export class PhoneStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private place = new THREE.Group();
  private spin = new THREE.Group();
  private screenCanvas = document.createElement("canvas");
  private backCanvas = document.createElement("canvas");
  private screenTex: THREE.CanvasTexture;
  private backTex: THREE.CanvasTexture;
  private anchors: HTMLElement[] = [];
  private tops: number[] = [];
  private poses: Pose[] = [];
  private smallPoses: Pose[] = [];
  private arts: ScreenArt[] = [];
  private shownArt = "";
  private pose: Pose | null = null;
  private speed = 0;
  private last = 0;
  private shown = false;
  private firstFrameDone = false;
  private onFirstFrame?: () => void;
  private reduced: boolean;
  private disposed = false;
  private modelReady: Promise<void> = Promise.resolve();
  private dpr: number;
  private dprMin: number;
  private frameCount = 0;
  private winFrames = 0;
  private winSlow = 0;
  private winVerySlow = 0;
  private onSlow?: () => void;
  private size = { w: 0, h: 0 };
  private grabbed = false;
  /** Something changed that the last rendered frame does not show yet (texture, size, visibility). */
  private dirty = true;
  /** Set false (off screen / tab hidden) to skip rendering; the caller keeps the single rAF loop. */
  visible = true;

  constructor(
    private canvas: HTMLCanvasElement,
    opts: { reduced: boolean; quality: StageQuality; onSlow?: () => void; onFirstFrame?: () => void }
  ) {
    this.reduced = opts.reduced;
    this.onSlow = opts.onSlow;
    this.onFirstFrame = opts.onFirstFrame;
    const q = opts.quality;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: q.antialias,
      alpha: true,
      powerPreference: "high-performance",
      stencil: false,
    });
    this.dpr = Math.min(window.devicePixelRatio || 1, q.dprCap);
    this.dprMin = Math.min(1, this.dpr);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
    this.camera.position.set(0, 0, CAM_Z);

    // Studio reflections are baked once; the generator and the room scene are freed right after.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04, 0.1, 100, { size: q.envSize }).texture;
    room.dispose();
    pmrem.dispose();
    const key = new THREE.DirectionalLight(0xffffff, 1.3);
    key.position.set(2, 3, 4);
    const rim = new THREE.DirectionalLight(0xbff5d6, 1.0);
    rim.position.set(-3, 1.5, -2);
    this.scene.add(key, rim);

    this.screenCanvas.width = 720;
    this.screenCanvas.height = Math.round((720 * SCREEN_H) / SCREEN_W);
    this.backCanvas.width = 720;
    this.backCanvas.height = Math.round((720 * BODY_H) / BODY_W);
    this.screenTex = new THREE.CanvasTexture(this.screenCanvas);
    this.backTex = new THREE.CanvasTexture(this.backCanvas);
    for (const t of [this.screenTex, this.backTex]) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.flipY = false;
      t.anisotropy = q.dprCap > 1.5 ? 4 : 2;
    }
    this.paintBlank();
    this.build();
    this.scene.add(this.place);
    this.place.add(this.spin);
    this.spin.rotation.y = REST_YAW;
    this.place.visible = false;
    this.resize();
  }

  /** Loads the Blender-made phone (public/models/phone.glb): meshes "Body", "Screen" (UV 0-1) and "Back" (UV 0-1). */
  private build() {
    const draco = new DRACOLoader().setDecoderPath("/draco/");
    const loader = new GLTFLoader().setDRACOLoader(draco);
    this.modelReady = loader
      .loadAsync("/models/phone.glb")
      .then((gltf) => {
        if (this.disposed) return;
        gltf.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          if (m.name === "Screen") {
            m.material = new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false });
          } else if (m.name === "Back") {
            const mat = m.material as THREE.MeshPhysicalMaterial;
            mat.map = this.backTex;
            mat.color.set(0xffffff);
            mat.envMapIntensity = 1.1;
            mat.needsUpdate = true;
          } else {
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const mat of mats as THREE.MeshStandardMaterial[]) mat.envMapIntensity = mat.metalness > 0.5 ? 1.6 : 1.2;
          }
        });
        this.spin.add(gltf.scene);
      })
      .catch(() => {
        /* model failed: canvas stays hidden, page still works */
      })
      .finally(() => draco.dispose());
  }

  private paintBlank() {
    const c = this.screenCanvas.getContext("2d")!;
    c.fillStyle = "#0c0f0d";
    c.fillRect(0, 0, this.screenCanvas.width, this.screenCanvas.height);
    const b = this.backCanvas.getContext("2d")!;
    b.fillStyle = "#f1ece1";
    b.fillRect(0, 0, this.backCanvas.width, this.backCanvas.height);
  }

  private async paint(art: ScreenArt) {
    const key = art.screen + "|" + art.icon;
    if (this.shownArt === key) return;
    this.shownArt = key;
    try {
      const [shot, icon] = await Promise.all([loadImage(art.screen), loadImage(art.icon)]);
      if (this.disposed || this.shownArt !== key) return;
      const cw = this.screenCanvas.width;
      const ch = this.screenCanvas.height;
      const c = this.screenCanvas.getContext("2d")!;
      c.fillStyle = "#0c0f0d";
      c.fillRect(0, 0, cw, ch);
      const s = Math.max(cw / shot.width, ch / shot.height);
      const dw = shot.width * s;
      const dh = shot.height * s;
      c.drawImage(shot, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
      // camera pill
      c.fillStyle = "#050605";
      roundedRect(c, cw / 2 - 70, 26, 140, 40, 20);
      c.fill();
      this.screenTex.needsUpdate = true;

      const bw = this.backCanvas.width;
      const bh = this.backCanvas.height;
      const b = this.backCanvas.getContext("2d")!;
      b.fillStyle = "#f1ece1";
      b.fillRect(0, 0, bw, bh);
      const is = bw * 0.42;
      const ix = (bw - is) / 2;
      const iy = bh * 0.42 - is / 2;
      b.save();
      roundedRect(b, ix, iy, is, is, is * 0.23);
      b.clip();
      b.drawImage(icon, ix, iy, is, is);
      b.restore();
      b.fillStyle = "#0b2a1c";
      b.textAlign = "center";
      b.font = `800 64px ${displayFont()}`;
      b.fillText("iStack", bw / 2, iy + is + 110);
      b.font = `500 34px ${displayFont()}`;
      b.globalAlpha = 0.7;
      b.fillText(art.name.length > 26 ? art.name.slice(0, 25) + "…" : art.name, bw / 2, iy + is + 162);
      b.globalAlpha = 1;
      this.backTex.needsUpdate = true;
      this.dirty = true;
    } catch {
      /* image failed: keep last art */
    }
  }

  setAnchors(anchors: HTMLElement[], poses: Pose[], smallPoses: Pose[], arts: ScreenArt[]) {
    this.anchors = anchors;
    this.poses = poses;
    this.smallPoses = smallPoses;
    this.arts = arts;
    this.measure();
  }

  currentArts() {
    return this.arts.slice();
  }

  /** Returns a promise that resolves when the first art is painted. */
  ready() {
    return Promise.all([this.modelReady, this.arts[0] ? this.paint(this.arts[0]) : null])
      .then(() => {
        // Compile shaders off the main thread where the browser supports it (KHR_parallel_shader_compile),
        // instead of a long task on the first rendered frame.
        if (this.disposed) return;
        this.place.visible = true;
        return this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
      })
      .then(() => {
        if (!this.shown) this.place.visible = false;
      });
  }

  measure() {
    const sy = window.scrollY;
    this.tops = this.anchors.map((a) => a.getBoundingClientRect().top + sy);
  }

  /** Sizes the drawing buffer to the canvas box (100lvh), so the mobile URL bar showing/hiding does not reallocate it. */
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (w !== this.size.w || h !== this.size.h) {
      this.size = { w, h };
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.dirty = true;
    }
    this.measure();
  }

  /** Keyboard: a push that turns the phone and lets it spring back to rest. */
  nudge(dir: number) {
    this.speed += dir * 7;
  }

  /** Pointer drag: dx in CSS px, dt in ms since the last move. On release the flick carries on, then springs back to rest. */
  drag(dx: number, dt: number) {
    const a = dx * 0.012;
    this.spin.rotation.y += a;
    if (dt > 0) this.speed = clamp((a / dt) * 1000, -14, 14);
  }

  grab(on: boolean) {
    this.grabbed = on;
  }

  /** Show the phone; onFirstFrame fires after the first frame with the model is drawn (the poster can fade then). */
  show() {
    this.shown = true;
    this.place.visible = true;
    this.dirty = true;
  }

  private small() {
    const w = this.size.w || window.innerWidth;
    const h = this.size.h || window.innerHeight;
    return (w < 820 && w / h <= 4 / 3) || w / h <= 0.8; // same as SMALL_MQ / tokens.css
  }

  private target(scrollY: number): { pose: Pose; idx: number; exit: number } {
    const poses = this.small() ? this.smallPoses : this.poses;
    const tops = this.tops;
    const n = tops.length;
    if (!n) return { pose: poses[0], idx: 0, exit: 0 };
    let i = 0;
    while (i < n - 2 && scrollY >= tops[i + 1]) i++;
    const span = tops[i + 1] - tops[i] || 1;
    const u = clamp((scrollY - tops[i]) / span);
    const k = easeInOutCubic(clamp((u - 0.04) / 0.68));
    const a = poses[i];
    const b = poses[Math.min(i + 1, n - 1)];
    const pose: Pose = {
      x: lerp(a.x, b.x, k),
      y: lerp(a.y, b.y, k),
      h: lerp(a.h, b.h, k),
      roll: lerp(a.roll, b.roll, k),
      pitch: lerp(a.pitch, b.pitch, k),
    };
    let exit = 0;
    if (scrollY > tops[n - 1]) exit = (scrollY - tops[n - 1]) / (this.size.h || window.innerHeight);
    if (exit > 0) pose.y -= exit;
    return { pose, idx: k > 0.5 ? Math.min(i + 1, n - 1) : i, exit };
  }

  /**
   * Dynamic resolution: over windows of 60 frames, if most frames are slow (not a few long-task spikes),
   * drop the pixel ratio a step; if even the lowest ratio stays very slow early on, ask for the static picture.
   */
  private adapt(dtMs: number) {
    if (dtMs <= 0 || dtMs > 250) return; // tab switches, debugger pauses
    this.frameCount++;
    if (this.frameCount < 12) return; // shader compile + first texture uploads
    this.winFrames++;
    if (dtMs > 22) this.winSlow++;
    if (dtMs > 45) this.winVerySlow++;
    if (this.winFrames < 60) return;
    const slow = this.winSlow / this.winFrames;
    const verySlow = this.winVerySlow / this.winFrames;
    this.winFrames = this.winSlow = this.winVerySlow = 0;
    if (slow > 0.6 && this.dpr > this.dprMin) {
      this.dpr = Math.max(this.dprMin, this.dpr - 0.25);
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(this.size.w, this.size.h, false);
      this.dirty = true;
    } else if (verySlow > 0.6 && this.dpr <= this.dprMin && this.frameCount < 600) {
      this.onSlow?.();
    }
  }

  /** Snap straight to the next target pose (no glide), e.g. after the canvas moved to another section. */
  jump() {
    this.pose = null;
    this.dirty = true;
  }

  /**
   * One frame; called from the page's single rAF loop. Phones pass `override`: the page works out the pose
   * itself (the canvas then sits inside the section it shows, so it scrolls natively with it).
   */
  frame(now: number, scrollY: number, override?: { pose: Pose; idx: number }) {
    if (this.disposed) return;
    if (!this.last) this.last = now;
    const dtMs = now - this.last;
    const dt = Math.min(0.05, dtMs / 1000);
    this.last = now;
    if (!this.visible || !this.poses.length) return;

    const { pose: tgt, idx, exit } = override ? { ...override, exit: 0 } : this.target(scrollY);
    if (exit > 1.4) {
      this.canvas.style.visibility = "hidden";
      return;
    }
    this.canvas.style.visibility = "visible";
    this.adapt(dtMs);
    const art = this.arts[idx];
    if (art) void this.paint(art);

    if (!this.pose) this.pose = { ...tgt };
    const f = this.reduced ? 1 : 1 - Math.exp(-dt * 7.5);
    let moved = false;
    for (const key of ["x", "y", "h", "roll", "pitch"] as const) {
      const d = (tgt[key] - this.pose[key]) * f;
      if (Math.abs(d) > 2e-5) moved = true;
      this.pose[key] += d;
    }
    const rot0 = this.spin.rotation.y;

    // No turntable and nothing tied to scroll: the phone rests at REST_YAW. A drag or flick turns it,
    // then a critically damped spring brings it back to the nearest rest turn.
    if (!this.grabbed) {
      const rot = this.spin.rotation.y;
      const turn = Math.PI * 2;
      const rest = REST_YAW + Math.round((rot - REST_YAW) / turn) * turn;
      const k = 26;
      const accel = -k * (rot - rest) - 2 * Math.sqrt(k) * this.speed;
      this.speed += accel * dt;
      this.spin.rotation.y += this.speed * dt;
      if (Math.abs(rot - rest) < 1e-4 && Math.abs(this.speed) < 1e-3) {
        this.spin.rotation.y = rest;
        this.speed = 0;
      }
    }

    // At rest nothing changes between frames: keep the last frame on the canvas instead of drawing it again.
    if (!moved && !this.dirty && !this.grabbed && this.spin.rotation.y === rot0 && this.firstFrameDone) return;
    this.dirty = false;

    const vh = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z;
    const vw = vh * this.camera.aspect;
    const p = this.pose;
    this.place.position.set((p.x - 0.5) * vw, -(p.y - 0.5) * vh, 0);
    this.place.scale.setScalar((p.h * vh) / BODY_H);
    this.place.rotation.set(THREE.MathUtils.degToRad(p.pitch), 0, THREE.MathUtils.degToRad(p.roll));
    this.renderer.render(this.scene, this.camera);
    if (this.shown && !this.firstFrameDone && this.spin.children.length) {
      this.firstFrameDone = true;
      this.onFirstFrame?.();
    }
  }

  dispose() {
    this.disposed = true;
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.screenTex.dispose();
    this.backTex.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
