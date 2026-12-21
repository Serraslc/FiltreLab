/**
 * Yorum notlarının sekiz düzeni. Her düzen, bir notun o andaki yerini, yönünü ve ışığını yazar.
 * Sahneler arası geçiş, iki düzenin not not harmanlanmasıdır.
 */
import { C, clamp, lerp, smooth } from "./journey";

/** x y z ölçek | qx qy qz qw | ışık çerçeve | r g b | opaklık */
export const STRIDE = 14;
export const TURN = Math.PI * 2;

export const SUN_R = 3.4;
export const RING_R = 5.2;
export const KARAR_R = 5.6;

export const PRICES = [2399, 2449, 2499, 2641, 2847];
export const AVERAGE = 2497;
const TOWER_GAP = 6;
const PER_ROW = 20;
const ROW_H = 0.33;
const LIRA_PER_ROW = 2847 / 42.7;
export const towerX = (k: number) => (k - 2) * TOWER_GAP;
export const towerTop = (price: number) => (price / LIRA_PER_ROW) * ROW_H;

/** Süzgeç sahnesinde kartlara bağlanan dört şüpheli not (sıra CLUES ile aynı, sayı yazının atlastaki yeri) */
export const PINS = [25, 24, 26, 27];
const PIN_AT = [[6, 3.3], [6.3, 0.8], [6.4, -1.7], [6.2, -4.2]];
const PIN_AT_TALL = [[-5.1, 2.9], [5.1, 2.9], [-5.3, 0.2], [5.3, 0.2]];

export type Slips = {
  n: number;
  /** Not başına 6 rastgele sayı */
  r: Float32Array;
  /** Olumlu mu (%62) */
  good: Uint8Array;
  /** Şüpheli mi (%34) */
  fake: Uint8Array;
};

export function makeSlips(n: number): Slips {
  let seed = 20261221;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = Float32Array.from({ length: n * 6 }, rnd);
  const pick = (share: number) => {
    const out = new Uint8Array(n);
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (let i = 0; i < Math.round(n * share); i++) out[order[i]] = 1;
    return out;
  };
  const good = pick(0.62);
  const fake = pick(0.34);
  // Dört bağlı not her zaman şüphelidir; oran yine tam %34 kalır
  for (const id of PINS) {
    if (fake[id]) continue;
    fake[id] = 1;
    fake[fake.findIndex((f, i) => f === 1 && !PINS.includes(i))] = 0;
  }
  return { n, r, good, fake };
}

type Out = Float32Array;

/** Euler (önce z, sonra x, sonra y) açılarını dördeyle yazar */
function rot(o: Out, x: number, y: number, z: number) {
  const cx = Math.cos(x / 2), sx = Math.sin(x / 2);
  const cy = Math.cos(y / 2), sy = Math.sin(y / 2);
  const cz = Math.cos(z / 2), sz = Math.sin(z / 2);
  o[4] = cy * sx * cz + sy * cx * sz;
  o[5] = sy * cx * cz - cy * sx * sz;
  o[6] = cy * cx * sz - sy * sx * cz;
  o[7] = cy * cx * cz + sy * sx * sz;
}

function put(o: Out, k: number, x: number, y: number, z: number, s: number, light: number, alpha = 1) {
  o[0] = C[k][0] + x;
  o[1] = C[k][1] + y;
  o[2] = C[k][2] + z;
  o[3] = s;
  o[8] = light;
  o[9] = 0;
  o[10] = o[11] = o[12] = 1;
  o[13] = alpha;
}

export type Ctx = { t: number; verdict: [number, number, number]; arcs: number; scale: number; tall: boolean };
export type StateFn = (S: Slips, i: number, c: Ctx, o: Out) => void;

export const waveAt = (x: number, z: number, t: number) =>
  0.55 * Math.sin(0.21 * x + 0.13 * z - 0.7 * t) + 0.3 * Math.sin(0.17 * z - 0.24 * x - 0.5 * t + 1.7);

/** 0 ve 1: ürünün çevresinde dönen yorum girdabı */
const vortex = (k: 0 | 1): StateFn => (S, i, { t, scale }, o) => {
  const a = i * 6, r = S.r;
  const q = Math.pow(r[a], 0.72);
  const rad = (k ? 6.6 : 6) + q * (k ? 21 : 27);
  // İki kollu sarmal: notların çoğu kollarda toplanır
  const arm = i % 5 < 3 ? (i % 2) * Math.PI + (r[a + 1] - 0.5) * 1.1 : r[a + 1] * TURN;
  const th = arm + rad * 0.16 + t * 0.075;
  const wob = Math.sin(t * (0.5 + r[a + 3]) + r[a + 4] * 40);
  const lift = (r[a + 2] - 0.5) * (1.1 + rad * (k ? 0.52 : 0.13)) + 0.5 * Math.sin(th * 2 + rad * 0.3) + (i % 9 ? 0 : (r[a + 5] - 0.35) * 15);
  const x = Math.cos(th) * rad;
  const z = Math.sin(th) * rad;
  put(o, k, x, lift + wob * 0.18, z, (0.62 + r[a + 5] * 0.42) * scale, 0.85 + r[a + 3] * 0.5);
  rot(o, -0.95 + (r[a + 4] - 0.5) * 1.5 + wob * 0.28, (r[a + 3] - 0.5) * 1.5, (r[a + 5] - 0.5) * 2.2 + wob * 0.2);
};

/** 2: iki akıntı. Üstte olumlular dik ve aydınlık, altta kalanlar düşük ve soluk */
const currents: StateFn = (S, i, { t, scale }, o) => {
  const a = i * 6, r = S.r;
  const good = S.good[i] === 1;
  const s = (r[a] + t * 0.016 * (good ? 1.15 : 0.8)) % 1;
  const d = lerp(92, 2, s);
  const x = (r[a + 1] - 0.5) * (22 + d * 1.25);
  const wob = Math.sin(t * (0.6 + r[a + 3]) + r[a + 4] * 40);
  // Orta açık, kenarlar kapanır: iki akıntı bir göz gibi aralanır
  const side = Math.abs(r[a + 1] - 0.5) * 2;
  const h =
    2.9 + 0.165 * d + r[a + 2] * (2.2 + d * 0.07) - side * side * (1.2 + d * 0.115) +
    1.25 * Math.sin(x * 0.14 + d * 0.1 + t * 0.4) + 0.5 * Math.sin(x * 0.33 - d * 0.16 + t * 0.6);
  put(o, 2, x, good ? h : -h, 14 - d, (0.95 + r[a + 5] * 0.5) * scale, good ? 1.6 : 0.9, smooth(0, 0.08, s));
  if (good) rot(o, 0.55 + wob * 0.16, (r[a + 3] - 0.5) * 0.7, (r[a + 4] - 0.5) * 0.5);
  else {
    rot(o, -0.85 + wob * 0.1, (r[a + 3] - 0.5) * 0.9, (r[a + 4] - 0.5) * 2.4);
    o[10] = 0.8;
    o[11] = 0.88;
    o[12] = 0.98;
  }
};

/** 3: süzgeç. Notlar yukarıdan dökülür; şüpheliler eleğin üstünde ayrılır, kalanlar düzenli bir sütun olur */
const sieve: StateFn = (S, i, { t, scale, tall }, o) => {
  const a = i * 6, r = S.r;
  const pin = PINS.indexOf(i);
  if (pin >= 0) {
    // Kenardan dışarı alınmış, okunacak kadar yakında bekleyen şüpheli not
    const [x, y] = (tall ? PIN_AT_TALL : PIN_AT)[pin];
    put(o, 3, x + Math.sin(t * 0.5 + pin) * 0.12, y + Math.sin(t * 0.7 + pin * 1.9) * 0.16, 3.2, tall ? 2.3 : 2.9, 1.15);
    rot(o, -0.28, 0.1 * Math.sin(t * 0.6 + pin), [-0.07, 0.06, -0.04, 0.08][pin] + 0.03 * Math.sin(t * 0.8 + pin * 2));
    o[11] = 0.74;
    o[12] = 0.54;
    return;
  }
  const s = (r[a] + t * 0.034) % 1;
  const y = 17 - 34 * s;
  const ends = smooth(0, 0.06, s) * (1 - smooth(0.93, 1, s));
  const wob = Math.sin(t * (0.8 + r[a + 3]) + r[a + 4] * 40);
  const th0 = r[a + 1] * TURN;
  if (y > 0) {
    const open = y / 17;
    const rad = Math.sqrt(r[a + 2]) * lerp(RING_R - 0.5, 11.5, Math.pow(open, 1.3));
    const th = th0 + open * 2.6 + t * 0.16;
    put(o, 3, Math.cos(th) * rad, y, Math.sin(th) * rad, (0.62 + r[a + 5] * 0.34) * scale, 1.05, ends);
    rot(o, (r[a + 3] - 0.5) * 2 + wob * 0.6, th + wob * 0.5, (r[a + 4] - 0.5) * 2.4);
    return;
  }
  const down = -y / 17;
  if (S.fake[i]) {
    // Eleğin üstünden kenara kayar, kenardan düşer
    const slide = smooth(0, 0.22, down);
    const rad = lerp(Math.sqrt(r[a + 2]) * (RING_R - 0.5), RING_R + 1 + r[a + 4] * 3.4, slide);
    const fall = Math.max(0, down - 0.16);
    const th = th0 + t * 0.16;
    put(o, 3, Math.cos(th) * rad, 0.15 - fall * fall * 26, Math.sin(th) * rad, (0.62 + r[a + 5] * 0.3) * scale, 1.2, ends * (1 - smooth(0.45, 0.85, down)));
    rot(o, lerp(-1.4, 0.6, slide) + fall * 3 * (r[a + 3] - 0.5), th, (r[a + 4] - 0.5) * 2 + fall * 3);
    o[9] = smooth(0, 0.1, down);
    return;
  }
  // Kalanlar: 24 dikmeli, düzenli bir silindir
  const settle = smooth(0, 0.18, down);
  const lane = Math.floor(r[a + 1] * 24);
  const th = lerp(th0 + t * 0.16, (lane / 24) * TURN + t * 0.16 + y * 0.05, settle);
  const rad = lerp(Math.sqrt(r[a + 2]) * (RING_R - 0.5), 3.1, settle);
  put(o, 3, Math.cos(th) * rad, y, Math.sin(th) * rad, lerp(0.7, 0.74, settle) * scale, 1.35, ends);
  rot(o, lerp((r[a + 3] - 0.5) * 2, 0, settle), Math.PI / 2 - th, lerp((r[a + 4] - 0.5) * 2, 0, settle));
};

/** 4: kolilerin çevresinde yere serili notlar */
const floor: StateFn = (S, i, { t, scale }, o) => {
  const a = i * 6, r = S.r;
  const th = r[a + 1] * TURN;
  const rad = 9.4 + Math.pow(r[a], 0.65) * 27;
  const x = Math.cos(th) * rad, z = Math.sin(th) * rad;
  const ring = Math.sin(rad * 0.55 - t * 1.1);
  put(o, 4, x, -0.7 + ring * 0.32 + r[a + 2] * 0.3, z, (0.8 + r[a + 5] * 0.35) * scale, 0.8 + ring * 0.25);
  rot(o, -Math.PI / 2 + ring * 0.22 * Math.sin(th) + (r[a + 3] - 0.5) * 0.3, (r[a + 4] - 0.5) * 0.2, -th + (r[a + 4] - 0.5) * 0.5);
};

/** 5: beş fiyat kulesi. Yükseklik doğrudan fiyattır; her sıra 20 not */
const TOWER_START = (() => {
  let sum = 0;
  return PRICES.map((p) => {
    const start = sum;
    sum += Math.round((p / LIRA_PER_ROW) * PER_ROW);
    return start;
  });
})();
const TOWER_TOTAL = TOWER_START[4] + Math.round((PRICES[4] / LIRA_PER_ROW) * PER_ROW);

const towers: StateFn = (S, i, { t }, o) => {
  const a = i * 6, r = S.r;
  const few = S.n < TOWER_TOTAL;
  if (!few && i >= TOWER_TOTAL) {
    const th = r[a + 1] * TURN + t * 0.05;
    const rad = 20 + r[a] * 24;
    put(o, 5, Math.cos(th) * rad, r[a + 2] * 22, -6 - r[a + 5] * 34, 0.7, 0.8);
    rot(o, r[a + 3] * 3 + t * 0.2, r[a + 4] * 3, t * 0.2);
    return;
  }
  // Az not varsa kuleler tepeden aşağı örülür; yükseklikler yine doğru kalır
  let k = 4;
  let j = i;
  if (few) {
    k = i % 5;
    const count = (k === 4 ? TOWER_TOTAL : TOWER_START[k + 1]) - TOWER_START[k];
    j = count - 1 - Math.floor(i / 5);
  } else {
    while (k && i < TOWER_START[k]) k--;
    j = i - TOWER_START[k];
  }
  const row = Math.floor(j / PER_ROW);
  const col = j % PER_ROW;
  const face = Math.floor(col / 5);
  const ry = (face * Math.PI) / 2;
  const along = ((col % 5) - 2) * 0.54;
  const nx = Math.sin(ry), nz = Math.cos(ry);
  const y = (row + 0.5) * ROW_H;
  const breathe = 1.36 + 0.035 * Math.sin(t * 1.3 + row * 0.5 + face);
  const over = k === 4 && y > towerTop(AVERAGE);
  put(o, 5, towerX(k) + nx * breathe + nz * along, y, nz * breathe - nx * along, few ? 0.52 : 0.51, over ? 2.1 : 0.95, few ? smooth(0, 90, Math.floor(S.n / 5) - Math.floor(i / 5)) : smooth(0.5, 5, y));
  rot(o, 0, ry, (r[a + 4] - 0.5) * 0.05);
  if (over) {
    o[11] = 0.84;
    o[12] = 0.32;
  }
};

/** 6: bütün notlar tek bir halkaya sarılır */
const ARC_COLORS = [
  [0.5, 0.79, 0.64],
  [0.92, 0.63, 0.42],
  [0.56, 0.71, 0.85],
];
const verdictRing: StateFn = (S, i, { t, verdict, arcs, scale }, o) => {
  const a = i * 6, r = S.r;
  const th = r[a] * TURN + t * 0.09;
  if (i % 5 === 0) {
    const rad = 11 + Math.pow(r[a + 1], 0.8) * 22;
    put(o, 6, Math.cos(th) * rad, Math.sin(th) * rad * 0.8, -4 - r[a + 2] * 16, 0.8, 0.9);
    rot(o, (r[a + 3] - 0.5) * 1.6 + Math.sin(t + r[a + 4] * 30) * 0.3, (r[a + 5] - 0.5) * 1.6, th);
  } else {
    const b = r[a + 1] * TURN + t * 0.5;
    const tube = 1.15 * Math.sqrt(0.25 + 0.75 * r[a + 2]);
    const rad = KARAR_R + Math.cos(b) * tube;
    put(o, 6, Math.cos(th) * rad, Math.sin(th) * rad, Math.sin(b) * tube, (0.5 + r[a + 5] * 0.3) * scale, 1.05 + 0.4 * Math.sin(b) + r[a + 3] * 0.45);
    rot(o, Math.sin(b) * 0.7, Math.cos(b) * 0.7, th + Math.PI / 2 + (r[a + 4] - 0.5) * 0.5);
  }
  const arc = ARC_COLORS[Math.floor((((th / TURN) % 1) + 1) * 3) % 3];
  for (let j = 0; j < 3; j++) o[10 + j] = lerp(1, lerp(arc[j], verdict[j], arcs), 0.62);
};

/** 7: karmaşa bitti, notlar sıra sıra */
const calm: StateFn = (S, i, { t, scale }, o) => {
  const a = i * 6, r = S.r;
  const cols = Math.round(Math.sqrt(S.n * 1.25));
  const rows = Math.ceil(S.n / cols);
  const x = ((i % cols) - (cols - 1) / 2) * (96 / cols);
  const row = Math.floor(i / cols) / rows;
  const z = lerp(21, -64, row);
  const h = waveAt(x, z, t);
  put(o, 7, x, h, z, 1.02 * scale, 1 + h * 0.32);
  rot(o, -1.12 + 0.18 * Math.cos(0.17 * z - 0.24 * x - 0.5 * t), 0.12 * Math.cos(0.21 * x + 0.13 * z - 0.7 * t), (r[a + 4] - 0.5) * 0.06);
};

export const STATES: StateFn[] = [vortex(0), vortex(1), currents, sieve, floor, towers, verdictRing, calm];

/* ── İplik: her sahnede başka bir işe yarayan tek çizgi ── */
export type ThreadFn = (s: number, t: number, o: Float32Array, k: number, start: [number, number, number]) => void;

const set = (o: Float32Array, k: number, c: number, x: number, y: number, z: number) => {
  o[k] = C[c][0] + x;
  o[k + 1] = C[c][1] + y;
  o[k + 2] = C[c][2] + z;
};

export const THREADS: ThreadFn[] = [
  // Giriş: bağlantı kutusundan çıkar, ürünün çevresini dolanır
  (s, t, o, k, start) => {
    const r = SUN_R + 0.55;
    if (s < 0.4) {
      const q = s / 0.4;
      const e = q * q * (3 - 2 * q);
      o[k] = lerp(start[0], -r, q);
      o[k + 1] = lerp(start[1], 0, e) + Math.sin(q * Math.PI) * Math.sin(t * 0.8 + q * 5) * 0.35;
      o[k + 2] = lerp(start[2], 0.2, q);
      return;
    }
    const q = (s - 0.4) / 0.6;
    const th = Math.PI + q * TURN * 1.02;
    const grow = r + q * 0.35;
    set(o, k, 0, Math.cos(th) * grow, Math.sin(th) * grow, 0.2);
  },
  (s, _t, o, k) => {
    // Girişteki halkanın devamı: açılar aynı kalır ki geçişte ürünün üstünden geçmesin
    const q = (s - 0.4) / 0.6;
    const r = SUN_R + 0.55 + (q < 0 ? q * q * 26 : q * 0.35);
    const th = Math.PI + q * TURN * (q < 0 ? 0.22 : 1.02);
    set(o, k, 1, Math.cos(th) * r, Math.sin(th) * r, 0.2);
  },
  (s, t, o, k) => set(o, k, 2, lerp(-34, 34, s), Math.sin(s * 9 + t * 0.5) * 1.1, -46),
  (s, t, o, k) => set(o, k, 3, Math.sin(s * 5 + t * 0.6) * 0.25, lerp(18, -18, s), Math.cos(s * 4 + t * 0.5) * 0.25),
  // İade: gidiş ve U dönüşü
  (s, _t, o, k) => {
    const th = lerp(-Math.PI * 0.5, Math.PI * 0.5, clamp((s - 0.38) / 0.24));
    if (s < 0.38) set(o, k, 4, 3.4, 2.6, lerp(26, -7, s / 0.38));
    else if (s < 0.62) set(o, k, 4, 6.2 + Math.sin(th) * 2.8, 2.6, -7 - Math.cos(th) * 2.8);
    else set(o, k, 4, 9, lerp(2.6, 6, (s - 0.62) / 0.38), lerp(-7, 26, (s - 0.62) / 0.38));
  },
  // Fiyat: ortalama çizgisi
  (s, _t, o, k) => set(o, k, 5, lerp(-46, 46, s), towerTop(AVERAGE), 1.6),
  (s, t, o, k) => {
    const th = s * TURN + t * 0.1;
    set(o, k, 6, Math.cos(th) * (KARAR_R - 1.55), Math.sin(th) * (KARAR_R - 1.55), 0.4);
  },
  // Kapanış: ufka giden yol
  (s, t, o, k) => {
    const z = lerp(24, -66, s);
    const x = Math.sin(s * 5.2 + 0.4) * 9 * (1 - s);
    set(o, k, 7, x, waveAt(x, z, t) + 0.9, z);
  },
];
