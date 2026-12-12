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

export interface ScreenArt {
  screen: string;
  icon: string;
  name: string;
}

const BODY_W = 0.78;
const BODY_H = 1.6;
const SCREEN_W = 0.732;
const SCREEN_H = 1.552;
const FOV = 26;
const CAM_Z = 10;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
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
  private nudgeLeft = 0;
  private raf = 0;
  private last = 0;
  private start = 0;
  private introAt = -1;
  private reduced: boolean;
  private onFrame?: (now: number) => void;
  private disposed = false;
  private modelReady: Promise<void> = Promise.resolve();
  visible = true;

  constructor(private canvas: HTMLCanvasElement, opts: { reduced: boolean; onFrame?: (now: number) => void }) {
    this.reduced = opts.reduced;
    this.onFrame = opts.onFrame;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
    this.camera.position.set(0, 0, CAM_Z);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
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
      t.anisotropy = 4;
    }
    this.paintBlank();
    this.build();
    this.scene.add(this.place);
    this.place.add(this.spin);
    this.spin.rotation.y = -0.5;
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

  setArt(index: number, art: ScreenArt) {
    this.arts[index] = art;
  }

  /** Returns a promise that resolves when the first art is painted. */
  ready() {
    return Promise.all([this.modelReady, this.arts[0] ? this.paint(this.arts[0]) : null]).then(() => undefined);
  }

  measure() {
    const sy = window.scrollY;
    this.tops = this.anchors.map((a) => a.getBoundingClientRect().top + sy);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.measure();
  }

  nudge(dir: number) {
    this.nudgeLeft += (dir * Math.PI) / 2;
  }

  drag(dx: number) {
    this.spin.rotation.y += dx * 0.012;
    this.speed = dx * 0.012 * 60;
  }

  startIntro() {
    if (this.introAt < 0) this.introAt = performance.now();
    this.place.visible = true;
  }

  private small() {
    return window.innerWidth < 820 || window.innerWidth / window.innerHeight < 0.8;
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
    if (scrollY > tops[n - 1]) exit = (scrollY - tops[n - 1]) / window.innerHeight;
    if (exit > 0) pose.y -= exit;
    return { pose, idx: k > 0.5 ? Math.min(i + 1, n - 1) : i, exit };
  }

  run(getScroll: () => number) {
    const tick = (now: number) => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(tick);
      this.onFrame?.(now);
      if (!this.last) {
        this.last = now;
        this.start = now;
      }
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (!this.visible || !this.poses.length) return;

      const y = getScroll();
      const { pose: tgt, idx, exit } = this.target(y);
      if (exit > 1.4) {
        this.canvas.style.visibility = "hidden";
        return;
      }
      this.canvas.style.visibility = "visible";
      const art = this.arts[idx];
      if (art) void this.paint(art);

      if (!this.pose) this.pose = { ...tgt };
      const f = this.reduced ? 1 : 1 - Math.exp(-dt * 7.5);
      for (const key of ["x", "y", "h", "roll", "pitch"] as const) {
        this.pose[key] += (tgt[key] - this.pose[key]) * f;
      }

      // Turntable
      if (!this.reduced) {
        const targetSpeed = (Math.PI * 2) / 9;
        this.speed += (targetSpeed - this.speed) * (1 - Math.exp(-dt * 2.2));
        this.spin.rotation.y += this.speed * dt;
      }
      if (this.nudgeLeft !== 0) {
        const step = this.nudgeLeft * (1 - Math.exp(-dt * 6));
        this.spin.rotation.y += step;
        this.nudgeLeft -= step;
        if (Math.abs(this.nudgeLeft) < 1e-4) this.nudgeLeft = 0;
      }

      // Intro rise
      let rise = 0;
      if (this.introAt >= 0 && !this.reduced) {
        const t = clamp((now - this.introAt) / 1000 - 0.3, 0, 0.75) / 0.75;
        rise = (1 - easeOutCubic(t)) * 0.95;
      }

      const vh = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z;
      const vw = vh * this.camera.aspect;
      const p = this.pose;
      this.place.position.set((p.x - 0.5) * vw, -(p.y + rise - 0.5) * vh, 0);
      this.place.scale.setScalar((p.h * vh) / BODY_H);
      this.place.rotation.set(THREE.MathUtils.degToRad(p.pitch), 0, THREE.MathUtils.degToRad(p.roll));
      this.renderer.render(this.scene, this.camera);
    };
    this.raf = requestAnimationFrame(tick);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.screenTex.dispose();
    this.backTex.dispose();
    this.renderer.dispose();
  }
}
