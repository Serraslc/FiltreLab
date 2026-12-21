"use client";

import { useEffect, useRef } from "react";

/**
 * Yerden kademe kademe yükselen taş sütun ve ona sarılan ip.
 * Gövde piksel piksel canvas'a çizilir; `phi` değişince yivler ve ip birlikte döner.
 * İpin serbest uçları sağa gerilir: sütun döndükçe ip sarılır, aşağı iner ve
 * üzerindeki adım etiketlerini ekranın sağından içeri çeker.
 */

const W = 360;
const H = 930;
const SHAFT_TOP = 92;
const SHAFT_BOTTOM = 800;
const FLUTES = 20;
const TEX = 512;
const RISE_MS = 560;
const HOLD_MS = 170;
const DRUM = (SHAFT_BOTTOM - SHAFT_TOP) / 6;
const TURN = Math.PI * 2;
const START_PHI = -TURN;
const ROPE_HALF = 7;
/** Etiketlerin ip üzerindeki yeri: 0 sütuna yakın, 1 ekranın sağ ucu. */
const TAG_SPOTS = [0.12, 0.7, 0.3, 0.9, 0.05, 0.5];
const PULL_MS = 1300;

type Part = { hw: number; box: boolean };

function profile(y: number): Part {
  if (y < 34) return { hw: 174, box: true };
  if (y < 78) return { hw: 112 + 56 * Math.cos(((y - 34) / 44) * (Math.PI / 2)), box: false };
  if (y < SHAFT_TOP) return { hw: y % 7 < 2 ? 109 : 113, box: false };
  if (y < SHAFT_BOTTOM) {
    const t = (y - SHAFT_TOP) / (SHAFT_BOTTOM - SHAFT_TOP);
    return { hw: 107 + 15 * t + 4 * Math.sin(t * Math.PI), box: false };
  }
  if (y < 812) return { hw: 129, box: false };
  if (y < 840) return { hw: 131 + 14 * Math.sin(((y - 812) / 28) * Math.PI), box: false };
  if (y < 852) return { hw: 133, box: false };
  if (y < 886) return { hw: 141 + 20 * Math.sin(((y - 852) / 34) * Math.PI), box: false };
  return { hw: 176, box: true };
}

/** Yatayda döngülü, damarlı taş dokusu. */
function makeTexture() {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const grid = Float32Array.from({ length: 64 * 128 }, rnd);
  const noise = (x: number, y: number, cells: number) => {
    const gx = (x / TEX) * cells;
    const gy = (y / TEX) * cells;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const sx = gx - x0;
    const sy = gy - y0;
    const fx = sx * sx * (3 - 2 * sx);
    const fy = sy * sy * (3 - 2 * sy);
    const at = (a: number, b: number) => grid[(b % 128) * 64 + (a % cells)];
    const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
    const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
  const out = new Float32Array(TEX * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < TEX; x++) {
      const n = noise(x, y, 6) * 0.5 + noise(x, y, 16) * 0.3 + noise(x, y, 60) * 0.2;
      const vein = Math.max(0, 1 - Math.abs(noise(x, y, 5) - 0.5) * 34);
      out[y * TEX + x] = 0.9 + n * 0.17 - vein * 0.09;
    }
  }
  return out;
}

function createRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const image = ctx.createImageData(W, H);
  const px = image.data;
  const tex = makeTexture();
  const cx = W / 2;
  // Işık sol üst önden gelir
  const LX = -0.62;
  const LY = -0.36;
  const LZ = 0.7;

  const paint = (phi: number, from: number, to: number) => {
    for (let y = from; y < to; y++) {
      const { hw, box } = profile(y);
      const next = profile(Math.min(H - 1, y + 1));
      const slope = next.box === box ? Math.max(-1.6, Math.min(1.6, next.hw - hw)) : 0;
      const len = Math.sqrt(1 + slope * slope);
      const fluted = y >= SHAFT_TOP && y < SHAFT_BOTTOM;
      const drum = (y - SHAFT_TOP) / ((SHAFT_BOTTOM - SHAFT_TOP) / 6);
      const joint = fluted && drum > 0.5 && Math.abs(drum - Math.round(drum)) < 0.011 && drum < 5.5;
      const endGap = Math.min(y - SHAFT_TOP, SHAFT_BOTTOM - y);

      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const dx = x + 0.5 - cx;
        const cover = hw - Math.abs(dx) + 0.5;
        if (cover <= 0) {
          px[i + 3] = 0;
          continue;
        }
        const u = Math.max(-0.999, Math.min(0.999, dx / hw));
        let light: number;
        let texX: number;

        if (box) {
          const edge = y < 3 || (y >= 886 && y < 889) ? 0.16 : 0;
          light = 0.74 - u * 0.2 + edge;
          texX = Math.floor((u + 1) * 160);
        } else {
          const angle = Math.asin(u);
          let normal = angle;
          let shade = 1;
          if (fluted) {
            const raw = ((angle + phi) * FLUTES) / (Math.PI * 2);
            const f = raw - Math.floor(raw);
            const c = f * 2 - 1;
            if (endGap > 13 * (1 - Math.sqrt(1 - c * c)) + 5) {
              normal = angle - c * 0.95 * (1 - c ** 8); // içbükey yiv
              shade = 0.72 + 0.28 * c * c;
            }
          }
          const nx = Math.sin(normal);
          const nz = Math.cos(normal);
          const dot = (nx * LX - slope * LY + nz * LZ) / len;
          light = (0.2 + 0.86 * Math.max(0, dot) + 0.1 * Math.max(0, u)) * shade;
          texX = Math.floor((((angle + phi) / (Math.PI * 2)) % 1 + 1) * TEX);
        }
        if (joint) light *= 0.55;

        // Gövdeye sarılı ip: her tamburda bir tur atan helis
        let rope = false;
        if (fluted) {
          const turn = Math.asin(u) + phi;
          const raw = y - SHAFT_TOP - DRUM * (0.25 + turn / TURN);
          const d = raw - DRUM * Math.round(raw / DRUM);
          if (Math.abs(d) < ROPE_HALF) {
            rope = true;
            const round = Math.sqrt(1 - (d / ROPE_HALF) ** 2);
            const strand = 0.8 + 0.2 * Math.sin(turn * 78 + d * 0.7);
            const side = Math.sqrt(1 - u * u) * LZ + u * LX;
            light = (0.42 + 0.6 * Math.max(0, side)) * (0.45 + 0.55 * round) * strand;
          } else if (d > 0 && d < ROPE_HALF + 9) {
            light *= 0.62 + (0.38 * (d - ROPE_HALF)) / 9; // ipin taşa düşen gölgesi
          }
        }
        const v = Math.min(1, light * tex[y * TEX + (texX % TEX)]);
        px[i] = v * (rope ? 232 : 226);
        px[i + 1] = v * (rope ? 216 : 223);
        px[i + 2] = v * (rope ? 176 : 215);
        px[i + 3] = Math.min(1, cover) * 255;
      }
    }
  };

  paint(0, 0, H);
  ctx.putImageData(image, 0, 0);
  return (phi: number) => {
    paint(phi, SHAFT_TOP, SHAFT_BOTTOM);
    ctx.putImageData(image, 0, 0, 0, SHAFT_TOP, W, SHAFT_BOTTOM - SHAFT_TOP);
  };
}

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

type Step = { name: string; cat: string };

export function StoneColumn({ steps }: { steps: Step[] }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dustRef = useRef<HTMLDivElement>(null);
  const ropesRef = useRef<SVGSVGElement>(null);
  const tagsRef = useRef<HTMLOListElement>(null);
  const count = steps.length;

  useEffect(() => {
    const stage = stageRef.current;
    const column = columnRef.current;
    const canvas = canvasRef.current;
    const render = canvas && createRenderer(canvas);
    if (!stage || !column || !canvas || !render || !ropesRef.current || !tagsRef.current) return;

    const ropes = [...ropesRef.current.querySelectorAll("g")];
    const tags = [...tagsRef.current.children] as HTMLElement[];
    const pulledAt: (number | null)[] = tags.map(() => null);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let scale = 1;
    let axis = 0;
    let top = 0;
    let tagWidths: number[] = [];
    const measure = () => {
      const s = stage.getBoundingClientRect();
      const c = column.getBoundingClientRect();
      width = s.width;
      height = s.height;
      scale = c.height / H;
      axis = c.left - s.left + c.width / 2;
      top = c.top - s.top;
      tagWidths = tags.map((tag) => tag.offsetWidth);
    };

    /** İpleri ve etiketleri çizer; bütün etiketler durulduysa true döner. */
    const drawRopes = (progress: number, phi: number, now: number) => {
      let settled = true;
      for (let i = 0; i < count; i++) {
        const local = Math.max(SHAFT_TOP + 12, SHAFT_TOP + DRUM * (i + 0.5 + phi / TURN));
        const x0 = axis + (profile(Math.min(local, SHAFT_BOTTOM - 1)).hw - 3) * scale;
        const y0 = top + (local + (1 - progress) * H) * scale;
        const visible = y0 < height - 6;
        if (visible && pulledAt[i] === null) pulledAt[i] = now;
        const age = pulledAt[i] === null ? 0 : now - pulledAt[i]!;
        const pull = reduced ? 1 : 1 - Math.pow(1 - Math.min(1, age / PULL_MS), 4);
        const seconds = age / 1000;
        const swing = reduced ? 0 : 9 * Math.exp(-1.9 * seconds) * Math.sin(5.2 * seconds);
        if (!reduced && age < 3000) settled = false;

        const x1 = width + 40;
        const sag = 9 + 34 * (1 - pull);
        const path = `M${x0} ${y0}Q${(x0 + x1) / 2} ${y0 + sag * 2} ${x1} ${y0 - 4}`;
        ropes[i].style.visibility = visible ? "visible" : "hidden";
        ropes[i].querySelectorAll("path").forEach((el) => el.setAttribute("d", path));

        const w = tagWidths[i];
        const room = Math.max(0, width - 24 - w - (x0 + 24));
        const target = x0 + 24 + room * TAG_SPOTS[i % TAG_SPOTS.length];
        const left = target + (width + 20 - target) * (1 - pull);
        const t = Math.min(1, (left + w / 2 - x0) / (x1 - x0));
        const y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * (y0 + sag * 2) + t * t * (y0 - 4);
        tags[i].style.visibility = visible ? "visible" : "hidden";
        tags[i].style.transform = `translate(${left}px, ${y}px) rotate(${swing}deg)`;
      }
      return settled;
    };

    const puff = () => {
      dustRef.current?.querySelectorAll("i").forEach((el, i) => {
        const side = i % 2 ? 1 : -1;
        el.animate(
          [
            { opacity: 0, transform: "translate(0,0) scale(.3)" },
            { opacity: 0.55, offset: 0.25 },
            { opacity: 0, transform: `translate(${side * (50 + i * 16)}px,-${14 + i * 5}px) scale(1.5)` },
          ],
          { duration: 900, easing: "cubic-bezier(.165,.84,.44,1)" },
        );
      });
    };

    let raf = 0;
    let start = 0;
    let puffed = 0;
    let risen = reduced;
    let settled = reduced;
    let lastPhi = Number.NaN;
    const scrollPhi = () => Math.min(1.1, window.scrollY * 0.0013);

    const frame = (now: number) => {
      raf = 0;
      start ||= now + 250;
      const elapsed = Math.max(0, now - start);
      const index = Math.min(count, Math.floor(elapsed / (RISE_MS + HOLD_MS)));
      const part = index >= count ? 0 : ease(Math.min(1, (elapsed % (RISE_MS + HOLD_MS)) / RISE_MS));
      const progress = reduced ? 1 : Math.min(1, (index + part) / count);
      risen = progress >= 1;

      canvas.style.transform = `translateY(${(1 - progress) * 100}%)`;
      const phi = START_PHI * (1 - progress) + (risen && !reduced ? scrollPhi() : 0);
      if (phi !== lastPhi) {
        lastPhi = phi;
        render(phi);
      }
      if (!reduced && elapsed > 0 && index < count && index + 1 !== puffed) {
        puffed = index + 1;
        puff();
      }
      settled = drawRopes(progress, phi, now);
      if (!risen || !settled) schedule();
    };
    const schedule = () => {
      raf ||= requestAnimationFrame(frame);
    };
    const onScroll = () => {
      if (risen && !reduced && window.scrollY < window.innerHeight * 1.3) schedule();
    };

    // Boyut değişince ve fontlar yüklenince etiket genişlikleri yeniden ölçülür
    const observer = new ResizeObserver(() => {
      measure();
      schedule();
    });
    observer.observe(stage);
    tags.forEach((tag) => observer.observe(tag));
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [count]);

  return (
    <div className="mn-stage" ref={stageRef}>
      <svg className="mn-ropes" ref={ropesRef} aria-hidden="true">
        {steps.map((s) => (
          <g key={s.name} style={{ visibility: "hidden" }}>
            <path />
            <path />
          </g>
        ))}
      </svg>
      <ol className="mn-tags" ref={tagsRef}>
        {steps.map((s, i) => (
          <li key={s.name}>
            <div>
              <span>{i + 1}</span>
              <strong>{s.name}</strong>
              <em>{s.cat}</em>
            </div>
          </li>
        ))}
      </ol>
      <div className="mn-column" ref={columnRef} aria-hidden="true">
        <canvas ref={canvasRef} width={W} height={H} style={{ transform: "translateY(100%)" }} />
        <div className="mn-column__dust" ref={dustRef}>
          {Array.from({ length: 6 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
