/**
 * Açılış sayfasının tek sahnesi. Kaydırma yereldir ve hiç durdurulmaz:
 * konumu okunur, yumuşatılır ve kamerayı, notları, ipliği ve metinleri birlikte sürer.
 */
import * as THREE from "three";
import { C, STATE_U, STOPS, UNIT, U_END, cameraKeys, clamp, lerp, rest, smooth, viewAt, type StopId, type V3 } from "./journey";
import {
  AVERAGE, PINS, PRICES, RING_R, STATES, STRIDE, SUN_R, THREADS, makeSlips, towerTop, towerX, type Ctx, type Slips,
} from "./states";
import { ATLAS_COLS, ATLAS_ROWS, boxTexture, slipAtlas } from "./textures";
import {
  BOX_FS, BOX_VS, DUST_FS, DUST_VS, NET_FS, PLANE_FS, SKY_FS, SKY_VS, SLIP_FS, SLIP_VS, SUN_FS, SUN_VS, THREAD_FS, THREAD_VS,
} from "./shaders";
import type { Rgb } from "./copy";

const BG: Rgb = [15 / 255, 15 / 255, 17 / 255];
const YELLOW: Rgb = [1, 0.78, 0.2];
const THREAD_N = 260;
const DUST_N = 420;
const RETURNED = new Set([3, 8, 14, 17, 22, 29, 31, 36, 40, 45, 52, 54, 59, 63, 68, 71, 77, 82, 86, 91, 97]);
const SPREAD = 0.42;
/** Aynı anda korunabilen metin bölgesi sayısı (gölgelendiricideki dizi boyuyla aynı) */
const RECTS = 6;

/** Sahne ışığı: yer, erim, parlaklık, gökyüzündeki hâle */
const LIGHTS: { p: V3; reach: number; k: number; fog: number; glow: number; flat: number }[] = [
  { p: [0, 0.6, 1.5], reach: 11, k: 1.1, fog: 52, glow: 1, flat: 1 },
  { p: [0, 0.6, 1.5], reach: 11, k: 1.05, fog: 52, glow: 1, flat: 1 },
  { p: [0, 0, -70], reach: 42, k: 0.55, fog: 95, glow: 0.95, flat: 2.6 },
  { p: [0, 1.4, 1], reach: 9, k: 0.92, fog: 60, glow: 0.8, flat: 1 },
  { p: [0, 6, 0], reach: 15, k: 0.95, fog: 62, glow: 0.7, flat: 1 },
  { p: [14, 16, 9], reach: 15, k: 0.95, fog: 74, glow: 0.75, flat: 1 },
  { p: [0, 0, 1], reach: 8, k: 1.1, fog: 62, glow: 1.05, flat: 1 },
  { p: [0, 5, -62], reach: 44, k: 1.05, fog: 92, glow: 1.25, flat: 2.2 },
];

type Rect = [number, number, number, number];
type Section = {
  id: StopId;
  u: number;
  half: number;
  el: HTMLElement;
  zones: HTMLElement[];
  rects: Rect[];
  k: number;
  on: boolean;
};
type Lead = { from: "sun" | "pin"; at: number; el: HTMLElement; line: SVGLineElement };

export type SceneOptions = {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  track: HTMLElement;
  onStop: (id: StopId) => void;
  onReady: () => void;
  onFail: () => void;
};

export class SuzgecScene {
  private o: SceneOptions;
  private gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
  private keys = cameraKeys(1.6);
  private W = 1;
  private H = 1;
  private unit = 700;
  private dpr = 1;
  private quality = 1;
  private slow = 0;
  private u = 0;
  private raf = 0;
  private last = 0;
  private time = 0;
  private born = 0;
  private dead = false;
  private slips: Slips;
  private scale = 1;
  private a = new Float32Array(STRIDE);
  private b = new Float32Array(STRIDE);
  private out: Float32Array;
  private sort: Float64Array;
  private geo!: THREE.InstancedBufferGeometry;
  private attrs: THREE.InstancedBufferAttribute[] = [];
  private common = {
    uRect: { value: Array.from({ length: RECTS }, () => new THREE.Vector4(-9999, -9999, 0, 0)) },
    uRectK: { value: new Array<number>(RECTS).fill(0) },
    uRes: { value: new THREE.Vector2(1, 1) },
    uT: { value: 0 },
    uLight: { value: new THREE.Vector3() },
    uLightC: { value: new THREE.Vector3() },
    uC: { value: new THREE.Vector3() },
    uBg: { value: new THREE.Vector3(...BG) },
    uFog: { value: 50 },
    uReach: { value: 12 },
  };
  private mats: Record<string, THREE.ShaderMaterial> = {};
  private sun!: THREE.Mesh;
  private halo!: THREE.Mesh;
  private net!: THREE.Mesh;
  private plane!: THREE.Mesh;
  private boxes!: THREE.Mesh;
  private boxPos!: THREE.InstancedBufferAttribute;
  private boxInfo!: THREE.InstancedBufferAttribute;
  private thread!: THREE.Mesh;
  private threadPts = new Float32Array(THREAD_N * 3);
  private sections: Section[] = [];
  private leads: Lead[] = [];
  private towerTags: HTMLElement[] = [];
  private lastRects: { id: StopId; rect: Rect; k: number }[] = [];
  /** Kartlara bağlı dört notun ekrandaki yeri */
  private pins = PINS.map(() => ({ x: 0, y: 0, w: 0, hw: 0, a: 0 }));
  private pointer = { x: 0, y: 0, px: -9999, py: -9999, dx: 0, dy: 0 };
  private verdict: Rgb = [0.92, 0.63, 0.42];
  private verdictNow: Rgb = [0.92, 0.63, 0.42];
  private flight: { from: number; to: number; t0: number; ms: number } | null = null;
  private stop: StopId | "" = "";
  private field: HTMLElement | null;
  private fine = matchMedia("(pointer: fine)").matches;
  private disposables: { dispose(): void }[] = [];
  private off: (() => void)[] = [];
  /** Ölçüm için: son saniyedeki kare sayısı */
  fps = 0;
  private frames = 0;
  private fpsAt = 0;

  constructor(o: SceneOptions) {
    this.o = o;
    this.gl = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: true, powerPreference: "high-performance", stencil: false });
    this.gl.autoClear = false;
    const small = Math.min(innerWidth, innerHeight) < 600;
    // Küçük ekranda daha az not, biraz daha iri çizilir
    this.slips = makeSlips(small ? 2300 : 4127);
    this.scale = small ? 1.25 : 1;
    this.out = new Float32Array(this.slips.n * STRIDE);
    this.sort = new Float64Array(this.slips.n);
    this.field = o.root.querySelector("[data-thread-start]");
    this.build();
    this.collect();
    this.layout();
    this.u = this.target();
    this.listen();
    this.born = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  /* ── Kurulum ─────────────────────────────────────────── */

  private material(name: string, vertexShader: string, fragmentShader: string, extra: Record<string, THREE.IUniform>, blend: "normal" | "pre" | "solid") {
    const m = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { ...this.common, ...extra },
      transparent: blend !== "solid",
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    if (blend === "pre") {
      m.blending = THREE.CustomBlending;
      m.blendSrc = THREE.OneFactor;
      m.blendDst = THREE.OneMinusSrcAlphaFactor;
      m.premultipliedAlpha = true;
    }
    this.mats[name] = m;
    this.disposables.push(m);
    return m;
  }

  private add(geo: THREE.BufferGeometry, mat: THREE.Material, order: number) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    this.scene.add(mesh);
    this.disposables.push(geo);
    return mesh;
  }

  private build() {
    const font = getComputedStyle(this.o.root).fontFamily || "sans-serif";
    const atlas = slipAtlas(font);
    const box = boxTexture();
    this.disposables.push(atlas, box);

    const sky = this.material("sky", SKY_VS, SKY_FS, { uGlow: { value: new THREE.Vector2() }, uGlowK: { value: 1 }, uFlat: { value: 1 } }, "solid");
    sky.depthTest = false;
    this.add(new THREE.PlaneGeometry(2, 2), sky, 0);

    // Ürün: sahnenin güneşi
    const photo = new THREE.TextureLoader().load("/images/urunler/kulaklik-genis.jpg", undefined, undefined, () => undefined);
    photo.colorSpace = THREE.NoColorSpace;
    photo.anisotropy = 4;
    this.disposables.push(photo);
    const sunMat = this.material("sun", SUN_VS, SUN_FS, { uMap: { value: photo }, uA: { value: 1 }, uRing: { value: 0 } }, "pre");
    sunMat.depthWrite = true; // arkasındaki notlar ürünün üstüne çizilmez
    this.sun = this.add(new THREE.PlaneGeometry(3.4, 3.4), sunMat, 2);
    this.sun.scale.setScalar(SUN_R);
    const haloMat = this.material("halo", SUN_VS, SUN_FS, { uMap: { value: photo }, uA: { value: 1 }, uRing: { value: 1 } }, "pre");
    this.halo = this.add(new THREE.PlaneGeometry(3.4, 3.4), haloMat, 4);
    this.halo.scale.setScalar(SUN_R);

    const plate = new THREE.PlaneGeometry(1, 1, 5, 1);
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = plate.index;
    this.geo.setAttribute("position", plate.attributes.position);
    const n = this.slips.n;
    for (const [name, size] of [["iPos", 4], ["iQuat", 4], ["iTint", 4], ["iInfo", 3]] as const) {
      const at = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size);
      at.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(name, at);
      this.attrs.push(at);
    }
    const slip = this.material("slip", SLIP_VS, SLIP_FS, { uMap: { value: atlas }, uCells: { value: new THREE.Vector2(ATLAS_COLS, ATLAS_ROWS) } }, "normal");
    slip.depthWrite = true;
    slip.depthTest = true;
    this.add(this.geo, slip, 3);

    const netMat = this.material("net", SUN_VS, NET_FS, { uA: { value: 0 } }, "pre");
    this.net = this.add(new THREE.PlaneGeometry(2.1, 2.1), netMat, 4);
    this.net.rotation.x = -Math.PI / 2;
    this.net.position.set(...C[3]);
    this.net.scale.setScalar(RING_R);

    const planeMat = this.material("plane", SUN_VS, PLANE_FS, { uA: { value: 0 } }, "pre");
    this.plane = this.add(new THREE.PlaneGeometry(2, 2), planeMat, 4);
    this.plane.rotation.x = -Math.PI / 2;
    this.plane.position.set(C[5][0], C[5][1] + towerTop(AVERAGE), C[5][2]);
    this.plane.scale.set(24, 7, 1);

    const cube = new THREE.BoxGeometry(1, 0.72, 1);
    const boxGeo = new THREE.InstancedBufferGeometry();
    boxGeo.index = cube.index;
    for (const k of ["position", "normal", "uv"]) boxGeo.setAttribute(k, cube.attributes[k]);
    this.boxPos = new THREE.InstancedBufferAttribute(new Float32Array(400), 4);
    this.boxInfo = new THREE.InstancedBufferAttribute(new Float32Array(300), 3);
    boxGeo.setAttribute("iPos", this.boxPos);
    boxGeo.setAttribute("iInfo", this.boxInfo);
    const boxMat = this.material("box", BOX_VS, BOX_FS, { uMap: { value: box } }, "normal");
    boxMat.depthWrite = true;
    boxMat.side = THREE.FrontSide;
    this.boxes = this.add(boxGeo, boxMat, 5);

    // İplik
    const tg = new THREE.BufferGeometry();
    const side = new Float32Array(THREAD_N * 2);
    const s = new Float32Array(THREAD_N * 2);
    const index: number[] = [];
    for (let i = 0; i < THREAD_N; i++) {
      side[i * 2] = -1;
      side[i * 2 + 1] = 1;
      s[i * 2] = s[i * 2 + 1] = i / (THREAD_N - 1);
      if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    tg.setIndex(index);
    for (const k of ["position", "aNext"]) {
      const at = new THREE.BufferAttribute(new Float32Array(THREAD_N * 6), 3);
      at.setUsage(THREE.DynamicDrawUsage);
      tg.setAttribute(k, at);
    }
    tg.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
    tg.setAttribute("aS", new THREE.BufferAttribute(s, 1));
    const threadMat = this.material("thread", THREAD_VS, THREAD_FS, { uA: { value: 1 }, uDraw: { value: 0 }, uWidth: { value: 1.3 }, uRes2: { value: new THREE.Vector2(1, 1) } }, "pre");
    this.thread = this.add(tg, threadMat, 6);

    const dg = new THREE.BufferGeometry();
    const d = Float32Array.from({ length: DUST_N * 4 }, (_, i) => this.slips.r[i * 3]);
    dg.setAttribute("aD", new THREE.BufferAttribute(d, 4));
    dg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DUST_N * 3), 3));
    const dustMat = this.material("dust", DUST_VS, DUST_FS, { uPx: { value: 1 }, uEye: { value: new THREE.Vector3() } }, "pre");
    const dust = new THREE.Points(dg, dustMat);
    dust.frustumCulled = false;
    dust.renderOrder = 7;
    this.scene.add(dust);
    this.disposables.push(dg);
  }

  private collect() {
    const { root } = this.o;
    this.sections = STOPS.flatMap((stop) => {
      const el = root.querySelector<HTMLElement>(`[data-stop="${stop.id}"]`);
      if (!el) return [];
      return [{ ...stop, el, zones: [...el.querySelectorAll<HTMLElement>("[data-clear]")], rects: [], k: 0, on: false }];
    });
    this.towerTags = [...root.querySelectorAll<HTMLElement>("[data-tower]")];
    this.leads = [...root.querySelectorAll<HTMLElement>("[data-lead]")].flatMap((el) => {
      const svg = el.closest("[data-stop]")?.querySelector("svg.sz-leads");
      if (!svg) return [];
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      svg.appendChild(line);
      this.off.push(() => line.remove());
      return [{ from: el.dataset.lead as Lead["from"], at: Number(el.dataset.at), el, line }];
    });
  }

  private listen() {
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) => {
      window.addEventListener(type, fn, { passive: true });
      this.off.push(() => window.removeEventListener(type, fn));
    };
    let timer = 0;
    on("resize", () => {
      // Telefonda adres çubuğunun açılıp kapanması sahneyi yeniden kurmasın
      if (innerWidth === this.W && Math.abs(innerHeight - this.H) < 130 && !this.fine) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => this.layout(), 120);
    });
    this.off.push(() => window.clearTimeout(timer));
    on("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      this.pointer.x = (e.clientX / innerWidth) * 2 - 1;
      this.pointer.y = (e.clientY / innerHeight) * 2 - 1;
      this.pointer.px = e.clientX;
      this.pointer.py = e.clientY;
    });
    const land = () => {
      this.flight = null;
    };
    on("wheel", land);
    on("touchstart", land);
    on("keydown", (e) => {
      if (/^(Arrow|Page|Home|End| )/.test(e.key)) land();
    });
    const lost = (e: Event) => {
      e.preventDefault();
      this.o.onFail();
    };
    this.o.canvas.addEventListener("webglcontextlost", lost);
    this.off.push(() => this.o.canvas.removeEventListener("webglcontextlost", lost));
    // Yazı tipleri yerleşince metin bölgeleri yeniden ölçülür
    void document.fonts?.ready.then(() => !this.dead && this.measure());
  }

  private layout() {
    this.W = innerWidth;
    this.H = innerHeight;
    this.unit = this.H * UNIT;
    this.o.track.style.height = `${Math.round(U_END * this.unit + this.H)}px`;
    this.dpr = Math.min(devicePixelRatio || 1, 1.75) * this.quality;
    this.gl.setPixelRatio(this.dpr);
    this.gl.setSize(this.W, this.H, false);
    this.keys = cameraKeys(this.W / this.H);
    this.cam.aspect = this.W / this.H;
    this.common.uRes.value.set(this.dpr, this.H * this.dpr);
    (this.mats.thread.uniforms.uRes2.value as THREE.Vector2).set(this.W * this.dpr, this.H * this.dpr);
    this.mats.thread.uniforms.uWidth.value = 1.7 * this.dpr;
    this.measure();
  }

  private measure() {
    for (const s of this.sections) s.rects = this.rectsOf(s);
  }

  private rectsOf(s: Section): Rect[] {
    return s.zones.flatMap((el) => {
      const r = el.getBoundingClientRect();
      return r.width ? [[r.left - 14, r.top - 12, r.right + 14, r.bottom + 12] as Rect] : [];
    });
  }

  /* ── Kaydırma ────────────────────────────────────────── */

  private scrolled() {
    return -this.o.track.getBoundingClientRect().top;
  }

  private target() {
    return clamp(this.scrolled() / this.unit, 0, U_END);
  }

  private yOf(u: number) {
    return Math.round(scrollY - this.scrolled() + u * this.unit);
  }

  flyTo(id: StopId) {
    const s = this.sections.find((x) => x.id === id);
    if (!s) return;
    const to = this.yOf(s.u);
    this.flight = { from: scrollY, to, t0: performance.now(), ms: clamp(700 + Math.abs(s.u - this.u) * 420, 900, 3200) };
  }

  step(dir: 1 | -1) {
    const now = this.flight ? (this.flight.to - this.yOf(0)) / this.unit : this.target();
    const next = dir > 0 ? this.sections.find((s) => s.u > now + 0.2) : [...this.sections].reverse().find((s) => s.u < now - 0.2);
    if (next) this.flyTo(next.id);
  }

  setVerdict(c: Rgb) {
    this.verdict = c;
  }

  /* ── Kare ────────────────────────────────────────────── */

  private frame = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    if (this.flight) {
      const k = clamp((now - this.flight.t0) / this.flight.ms);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      window.scrollTo(0, lerp(this.flight.from, this.flight.to, e));
      if (k >= 1) this.flight = null;
    }
    const gone = this.scrolled() > U_END * this.unit + this.H;
    if (document.hidden || gone) {
      this.last = 0;
      return;
    }
    const raw = this.last ? (now - this.last) / 1000 : 0.016;
    const dt = Math.min(0.05, raw);
    const first = !this.last && this.frames === 0;
    this.last = now;
    this.time += dt;
    this.count(now, raw);

    const to = this.target();
    this.u += (to - this.u) * (1 - Math.exp(-dt * 6.5));
    if (Math.abs(to - this.u) < 0.0004) this.u = to;

    this.light(dt);
    this.camera(dt);
    this.texts(dt);
    this.moveSlips();
    this.props();
    this.moveThread();
    this.gl.clear();
    this.gl.render(this.scene, this.cam);
    this.labels();
    if (first) this.o.onReady();
  };

  private count(now: number, dt: number) {
    this.frames++;
    if (now - this.fpsAt > 1000) {
      this.fps = Math.round((this.frames * 1000) / (now - this.fpsAt));
      this.frames = 1;
      this.fpsAt = now;
    }
    // Yavaş cihazda kare değil piksel azalır
    if (now - this.born < 3000 || dt > 0.2) return;
    this.slow = this.slow * 0.96 + (dt > 0.026 ? 0.04 : 0);
    if (this.slow > 0.55 && this.quality > 0.5) {
      this.quality *= 0.82;
      this.slow = 0;
      this.layout();
    }
  }

  /** Bulunulan not düzeni ve sonrakine geçiş oranı */
  private phase(): [number, number] {
    let k = 0;
    while (k < STATE_U.length - 2 && this.u >= STATE_U[k + 1]) k++;
    return [k, rest((this.u - STATE_U[k]) / (STATE_U[k + 1] - STATE_U[k]), 0.12)];
  }

  private light(dt: number) {
    const [k, p] = this.phase();
    const a = LIGHTS[k], b = LIGHTS[k + 1];
    const c = this.common;
    const w = (i: number, l: { p: V3 }, j: number) => C[i][j] + l.p[j];
    c.uLight.value.set(lerp(w(k, a, 0), w(k + 1, b, 0), p), lerp(w(k, a, 1), w(k + 1, b, 1), p), lerp(w(k, a, 2), w(k + 1, b, 2), p));
    const e = 1 - Math.exp(-dt * 4);
    for (let j = 0; j < 3; j++) this.verdictNow[j] += (this.verdict[j] - this.verdictNow[j]) * e;
    const v = smooth(9, 9.7, this.u) * (1 - smooth(10.1, 10.8, this.u));
    // Ara sözde sahne kararır, geriye iplik kalır
    const hush = 1 - 0.15 * smooth(8.3, 8.7, this.u) * (1 - smooth(8.9, 9.3, this.u));
    const K = lerp(a.k, b.k, p) * hush;
    c.uLightC.value.set(...([0, 1, 2].map((j) => lerp(YELLOW[j], this.verdictNow[j], v) * K) as V3));
    c.uC.value.set(...([0, 1, 2].map((j) => lerp(YELLOW[j], this.verdictNow[j], v)) as V3));
    c.uFog.value = lerp(a.fog, b.fog, p);
    c.uReach.value = lerp(a.reach, b.reach, p);
    c.uT.value = this.time;
    this.mats.sky.uniforms.uGlowK.value = lerp(a.glow, b.glow, p) * hush * (this.W < this.H ? 0.6 : 1);
    this.mats.sky.uniforms.uFlat.value = lerp(a.flat, b.flat, p);
  }

  private camera(dt: number) {
    const v = viewAt(this.keys, this.u);
    const m = this.pointer;
    m.dx += (m.x - m.dx) * (1 - Math.exp(-dt * 2.4));
    m.dy += (m.y - m.dy) * (1 - Math.exp(-dt * 2.4));
    const t = this.time;
    const cam = this.cam;
    cam.fov = v.fov;
    cam.position.set(...v.pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(...v.look);
    cam.translateX(m.dx * 0.7 + Math.sin(t * 0.31) * 0.12);
    cam.translateY(-m.dy * 0.42 + Math.sin(t * 0.47) * 0.1);
    cam.lookAt(...v.look);
    // Mercek kaydırma: özneyi yana alır, bakış açısını bozmaz
    cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] = -v.sx;
    cam.projectionMatrix.elements[9] = -v.sy;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();
    const g = this.project(this.common.uLight.value.x, this.common.uLight.value.y, this.common.uLight.value.z);
    (this.mats.sky.uniforms.uGlow.value as THREE.Vector2).set(clamp(g.x, -this.W, 2 * this.W) * this.dpr, (this.H - clamp(g.y, -this.H, 2 * this.H)) * this.dpr);
    this.mats.dust.uniforms.uPx.value = (this.H * this.dpr) / (2 * Math.tan((v.fov * Math.PI) / 360));
    (this.mats.dust.uniforms.uEye.value as THREE.Vector3).copy(cam.position);
  }

  private tmp = new THREE.Vector4();
  private project(x: number, y: number, z: number) {
    const p = this.tmp.set(x, y, z, 1).applyMatrix4(this.cam.matrixWorldInverse).applyMatrix4(this.cam.projectionMatrix);
    const w = Math.max(p.w, 0.05);
    return { x: ((p.x / w + 1) / 2) * this.W, y: ((1 - p.y / w) / 2) * this.H, w: p.w };
  }

  /** Metin pencereleri ve her metnin korunan bölgesi */
  private texts(dt: number) {
    let near: Section | null = null;
    for (const s of this.sections) {
      const d = Math.abs(this.u - s.u);
      const on = d < s.half;
      if (!near || d < Math.abs(this.u - near.u)) near = s;
      if (on !== s.on) {
        s.on = on;
        s.el.toggleAttribute("data-on", on);
        if (on) s.rects = this.rectsOf(s);
      }
      s.k += ((on ? 1 : 0) - s.k) * (1 - Math.exp(-dt * (on ? 11 : 6)));
    }
    if (near && near.id !== this.stop) {
      this.stop = near.id;
      this.o.onStop(near.id);
    }
    this.lastRects = this.sections
      .filter((s) => s.k > 0.01)
      .sort((x, y) => y.k - x.k)
      .flatMap((s) => s.rects.map((rect) => ({ id: s.id, rect, k: clamp(s.k * 1.02) })))
      .slice(0, RECTS);
    for (let i = 0; i < RECTS; i++) {
      const r = this.lastRects[i];
      this.common.uRectK.value[i] = r ? r.k : 0;
      if (!r) continue;
      const [x0, y0, x1, y1] = r.rect;
      this.common.uRect.value[i].set(
        ((x0 + x1) / 2) * this.dpr, (this.H - (y0 + y1) / 2) * this.dpr, ((x1 - x0) / 2) * this.dpr, ((y1 - y0) / 2) * this.dpr,
      );
    }
  }

  private moveSlips() {
    const S = this.slips, n = S.n, A = this.a, B = this.b, out = this.out;
    const [k, p] = this.phase();
    const fa = STATES[k], fb = STATES[k + 1];
    const ctx: Ctx = { t: this.time, verdict: this.verdictNow, arcs: smooth(9.35, 9.75, this.u), scale: this.scale, tall: this.W / this.H < 0.85 };
    const V = this.cam.matrixWorldInverse.elements, P = this.cam.projectionMatrix.elements;
    const W = this.W, H = this.H;
    const intro = clamp((performance.now() - this.born) / 2200);
    const sunK = 1 - smooth(1.9, 2.5, this.u);
    const sun = sunK > 0 ? this.project(0, 0, 0) : null;
    const sunPx = sun ? ((SUN_R * P[5]) / Math.max(sun.w, 0.1)) * (H / 2) : 0;
    const pins = this.pins;
    const pinned = k === 3 || (k === 2 && p > 0.5);
    const seen = [0, 0, 0, 0];
    const fly = 5 + 4 * Math.min(1, p * (1 - p) * 4);
    let m = 0;
    for (let i = 0; i < n; i++) {
      const pin = PINS.indexOf(i);
      // Bağlı notlar sahneye ilk gelir, sahneden en son ayrılır
      const rnd = pin < 0 || k < 2 || k > 3 ? S.r[i * 6 + 5] : k === 2 ? 0 : 1;
      let q = clamp(p * (1 + SPREAD) - rnd * SPREAD);
      q = q * q * (3 - 2 * q);
      if (q < 1) fa(S, i, ctx, A);
      if (q > 0) fb(S, i, ctx, B);
      const o = q >= 1 ? B : A;
      if (q > 0 && q < 1) {
        const dot = A[4] * B[4] + A[5] * B[5] + A[6] * B[6] + A[7] * B[7];
        const sg = dot < 0 ? -1 : 1;
        for (let j = 0; j < STRIDE; j++) A[j] = A[j] * (1 - q) + B[j] * q * (j > 3 && j < 8 ? sg : 1);
        // Yol boyunca kavis ve savrulma
        const arc = Math.sin(q * Math.PI);
        A[0] += arc * (S.r[i * 6 + 1] - 0.5) * fly * 2;
        A[1] += arc * (S.r[i * 6 + 2] - 0.3) * fly;
        A[4] += arc * Math.sin(this.time * 1.4 + rnd * 30) * 0.6;
        A[6] += arc * Math.cos(this.time * 1.1 + rnd * 20) * 0.6;
        const l = 1 / Math.hypot(A[4], A[5], A[6], A[7]);
        A[4] *= l; A[5] *= l; A[6] *= l; A[7] *= l;
      }
      if (intro < 1) {
        // İlk açılış: notlar dağınık başlar, girdaba oturur
        const e = clamp(intro * 1.5 - rnd * 0.5);
        const f = 1 - Math.pow(1 - e, 4);
        o[0] *= lerp(1.9, 1, f);
        o[1] += (1 - f) * (S.r[i * 6 + 2] - 0.5) * 26;
        o[13] *= smooth(0, 0.35, e);
      }
      const x = o[0], y = o[1], z = o[2];
      const vz = V[2] * x + V[6] * y + V[10] * z + V[14];
      const w = -vz;
      if (w < 0.6) continue;
      const vx = V[0] * x + V[4] * y + V[8] * z + V[12];
      const vy = V[1] * x + V[5] * y + V[9] * z + V[13];
      const sx = ((P[0] * vx + P[8] * vz) / w + 1) * 0.5 * W;
      const sy = (1 - (P[5] * vy + P[9] * vz) / w) * 0.5 * H;
      const half = ((o[3] * P[5]) / w) * H * 0.27;
      if (sx < -half * 2 || sx > W + half * 2 || sy < -half * 2 || sy > H + half * 2) continue;
      let alpha = o[13] * smooth(3.2, 8, w);
      for (const r of this.lastRects) {
        if (pin >= 0 && r.id === "sahte") continue;
        const dx = Math.max(r.rect[0] - sx, 0, sx - r.rect[2]) - half;
        const dy = Math.max(r.rect[1] - sy, 0, sy - r.rect[3]) - half;
        // Kenar düz bir çizgi olmasın diye her notun mesafesi biraz farklı
        // Girişte seyrelme daha uzun: başlığın yanında kesik bir çizgi değil, incelen bir alan kalır
        const far = r.id === "giris" ? 2.6 : 1;
        alpha *= 1 - r.k * (1 - smooth(4 + rnd * 46 * far, 40 + rnd * 84 * far, Math.hypot(Math.max(dx, 0), Math.max(dy, 0))));
      }
      if (pinned) {
        if (pin >= 0) {
          const at = pins[pin];
          at.x = sx;
          at.y = sy;
          at.w = w;
          at.hw = ((o[3] * P[5]) / w) * H * 0.25;
          seen[pin] = alpha * smooth(0.9, 1, q === 0 ? 1 : k === 2 ? q : 1 - q) * (1 - smooth(4.64, 4.76, this.u));
        } else {
          // Bağlı notun önünden geçen, onu kapatmaz
          for (const at of pins) {
            if (at.a > 0.02 && w < at.w + 0.6 && Math.abs(sx - at.x) < at.hw + half && Math.abs(sy - at.y) < at.hw * 0.62 + half) alpha *= 1 - at.a;
          }
        }
      }
      if (sun && w < sun.w + 1) {
        // Ürünün önünden geçen notlar onu kapatmaz
        const d = Math.hypot(sx - sun.x, sy - sun.y);
        alpha *= 1 - sunK * (1 - smooth(sunPx * 1.0, sunPx * 1.22 + half, d));
      }
      if (pin >= 0 && k > 2) alpha *= 1 - smooth(4.68, 4.84, this.u);
      if (alpha < 0.012) continue;
      // Kaybolan not saydamlaşmaz, küçülür: üst üste binen soluk kâğıtlar oluşmaz
      let light = o[8], size = o[3] * (0.3 + 0.7 * alpha);
      alpha = smooth(0, 0.45, alpha);
      const hx = sx - this.pointer.px, hy = sy - this.pointer.py;
      if (hx * hx + hy * hy < 19600) {
        const h = 1 - (hx * hx + hy * hy) / 19600;
        light *= 1 + h * 0.7;
        size *= 1 + h * 0.28;
      }
      const j = m * STRIDE;
      out[j] = x; out[j + 1] = y; out[j + 2] = z; out[j + 3] = size;
      for (let c = 4; c < STRIDE; c++) out[j + c] = o[c];
      out[j + 8] = light;
      out[j + 13] = alpha;
      // Uzaktan yakına sıralama: derinlik + (sıra, not) tek sayıda
      this.sort[m] = -Math.floor(w * 200) * 67108864 + m * 8192 + i;
      m++;
    }
    pins.forEach((at, i) => (at.a = seen[i]));
    const keys = this.sort.subarray(0, m).sort();
    const [iPos, iQuat, iTint, iInfo] = this.attrs.map((x) => x.array as Float32Array);
    const cells = ATLAS_COLS * ATLAS_ROWS;
    for (let s = 0; s < m; s++) {
      let low = keys[s] % 67108864;
      if (low < 0) low += 67108864;
      const j = Math.floor(low / 8192) * STRIDE;
      const id = low % 8192;
      const p4 = s * 4, p3 = s * 3;
      iPos[p4] = out[j]; iPos[p4 + 1] = out[j + 1]; iPos[p4 + 2] = out[j + 2]; iPos[p4 + 3] = out[j + 3];
      iQuat[p4] = out[j + 4]; iQuat[p4 + 1] = out[j + 5]; iQuat[p4 + 2] = out[j + 6]; iQuat[p4 + 3] = out[j + 7];
      iTint[p4] = out[j + 10]; iTint[p4 + 1] = out[j + 11]; iTint[p4 + 2] = out[j + 12]; iTint[p4 + 3] = out[j + 13];
      iInfo[p3] = out[j + 8]; iInfo[p3 + 1] = out[j + 9]; iInfo[p3 + 2] = id % cells;
    }
    for (const at of this.attrs) {
      at.clearUpdateRanges();
      at.addUpdateRange(0, m * at.itemSize);
      at.needsUpdate = true;
    }
    this.geo.instanceCount = m;
  }

  /** Nesneler: ürün, elek, ortalama düzlemi, koliler */
  private props() {
    const u = this.u;
    const show = (mesh: THREE.Mesh, a: number, mat: string) => {
      mesh.visible = a > 0.003;
      this.mats[mat].uniforms.uA.value = a;
    };
    const sunA = (1 - smooth(1.95, 2.45, u)) * clamp((performance.now() - this.born) / 900);
    show(this.sun, sunA, "sun");
    show(this.halo, sunA, "halo");
    this.sun.quaternion.copy(this.cam.quaternion);
    this.halo.quaternion.copy(this.cam.quaternion);
    show(this.net, smooth(3.6, 4.15, u) * (1 - smooth(4.95, 5.3, u)), "net");
    show(this.plane, smooth(7.2, 7.7, u) * (1 - smooth(8.2, 8.5, u)), "plane");

    const boxA = smooth(5.75, 6.2, u) * (1 - smooth(6.85, 7.2, u));
    this.boxes.visible = boxA > 0.003;
    if (!this.boxes.visible) return;
    const pos = this.boxPos.array as Float32Array, info = this.boxInfo.array as Float32Array;
    const go = smooth(5.95, 6.4, u);
    const pt = new Float32Array(3);
    let r = 0;
    for (let i = 0; i < 100; i++) {
      const col = i % 10, row = Math.floor(i / 10);
      let x = C[4][0] + (col - 4.5) * 1.28, y = C[4][1] - 0.4, z = C[4][2] + (row - 4.5) * 1.28;
      const drop = smooth(0, 1, clamp(boxA * 1.6 - ((col + row) / 18) * 0.6));
      y += (1 - drop) * 5;
      let ang = 0, back = 0, alpha = drop, size = 1.02;
      if (RETURNED.has(i)) {
        const s = (r / 21 + this.time * 0.022) % 1;
        THREADS[4](0.2 + s * 0.78, 0, pt, 0, [0, 0, 0]);
        const e = clamp(go * 1.7 - (r / 21) * 0.7);
        const k = e * e * (3 - 2 * e);
        x = lerp(x, pt[0], k);
        y = lerp(y, pt[1] + 0.35, k) + Math.sin(k * Math.PI) * 2.4;
        z = lerp(z, pt[2], k);
        ang = k * (s < 0.24 ? 0 : s < 0.5 ? ((s - 0.24) / 0.26) * Math.PI : Math.PI) + Math.sin(this.time + r) * 0.06 * k;
        back = k;
        alpha *= lerp(1, smooth(0, 0.08, s) * (1 - smooth(0.88, 1, s)), k);
        size = lerp(1.02, 0.98, k);
        r++;
      }
      pos.set([x, y, z, size], i * 4);
      info.set([ang, back, alpha * smooth(0, 0.3, boxA)], i * 3);
    }
    this.boxPos.needsUpdate = this.boxInfo.needsUpdate = true;
  }

  /** İpliğin başlangıcı: ekrandaki bağlantı kutusunun sağ ucu */
  private threadStart(): V3 {
    const r = this.field?.getBoundingClientRect();
    const tall = this.W / this.H < 0.85;
    const sx = r && r.width ? (tall ? r.left + r.width / 2 : r.right) : this.W * 0.4;
    const sy = r && r.width ? (tall ? r.top : r.top + r.height / 2) : this.H * 0.6;
    const v = new THREE.Vector3((sx / this.W) * 2 - 1, 1 - (sy / this.H) * 2, 0.5).unproject(this.cam).sub(this.cam.position);
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion);
    v.multiplyScalar(14 / v.dot(f)).add(this.cam.position);
    return [v.x, v.y, v.z];
  }

  private start: V3 = [0, 0, 0];
  private moveThread() {
    const [k, p] = this.phase();
    const pts = this.threadPts;
    if (this.u < 0.45) this.start = this.threadStart();
    const a = new Float32Array(3), b = new Float32Array(3);
    for (let i = 0; i < THREAD_N; i++) {
      const s = i / (THREAD_N - 1);
      const q = clamp(p * 1.3 - s * 0.3);
      const e = q * q * (3 - 2 * q);
      THREADS[k](s, this.time, a, 0, this.start);
      THREADS[k + 1](s, this.time, b, 0, this.start);
      for (let j = 0; j < 3; j++) pts[i * 3 + j] = lerp(a[j], b[j], e);
    }
    const pos = this.thread.geometry.attributes.position as THREE.BufferAttribute;
    const nxt = this.thread.geometry.attributes.aNext as THREE.BufferAttribute;
    for (let i = 0; i < THREAD_N; i++) {
      const j = Math.min(i, THREAD_N - 2) * 3;
      const d = i === THREAD_N - 1;
      for (let s = 0; s < 2; s++) {
        const v = i * 2 + s;
        pos.setXYZ(v, pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
        // Son noktada yön bir önceki parçadan alınır
        const x = pts[j + 3] - pts[j], y = pts[j + 4] - pts[j + 1], z = pts[j + 5] - pts[j + 2];
        nxt.setXYZ(v, pts[i * 3] + x, pts[i * 3 + 1] + y, pts[i * 3 + 2] + z);
      }
      if (d) break;
    }
    pos.needsUpdate = nxt.needsUpdate = true;
    const draw = clamp((performance.now() - this.born - 700) / 2200);
    this.mats.thread.uniforms.uDraw.value = 1 - Math.pow(1 - draw, 3) + (draw >= 1 ? 0.01 : 0);
  }

  /** Dünyadaki noktalara bağlı yazılar: kule etiketleri ve bağlantı çizgileri */
  private labels() {
    const fiyat = this.sections.find((s) => s.id === "fiyat");
    if (fiyat && fiyat.k > 0.01) {
      this.towerTags.forEach((el, i) => {
        const q = this.project(C[5][0] + towerX(i), C[5][1] + towerTop(PRICES[i]) + 0.5, C[5][2] + 1.4);
        el.style.transform = `translate3d(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      });
    }
    for (const l of this.leads) {
      const sec = this.sections.find((s) => s.el.contains(l.el));
      if (!sec || sec.k < 0.01) continue;
      const box = l.el.getBoundingClientRect();
      let q;
      if (l.from === "sun") {
        const th = (l.at * Math.PI) / 180;
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.cam.quaternion).multiplyScalar(Math.cos(th) * SUN_R * 1.02);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.cam.quaternion).multiplyScalar(Math.sin(th) * SUN_R * 1.02);
        q = this.project(right.x + up.x, right.y + up.y, right.z + up.z);
      } else {
        // Çizgi ancak ucundaki not gerçekten yerindeyse görünür
        const at = this.pins[l.at];
        q = { x: at.x + at.hw + 3, y: at.y };
        l.line.style.opacity = String(0.8 * smooth(0.6, 1, at.a));
      }
      l.line.setAttribute("x1", q.x.toFixed(1));
      l.line.setAttribute("y1", q.y.toFixed(1));
      l.line.setAttribute("x2", (box.left - 6).toFixed(1));
      l.line.setAttribute("y2", (box.top + box.height / 2).toFixed(1));
    }
  }

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.off.forEach((f) => f());
    this.sections.forEach((s) => s.el.removeAttribute("data-on"));
    this.o.track.style.height = "";
    this.disposables.forEach((d) => d.dispose());
    this.gl.dispose();
  }
}
