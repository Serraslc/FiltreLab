/** Yolculuk: duraklar, sahne merkezleri ve kamera. `u` kaydırmanın tek sayıya indirgenmiş hâlidir. */

export type V3 = [number, number, number];

/** Bir `u` birimi, ekran yüksekliğinin kaçta kaçı */
export const UNIT = 0.8;
export const U_END = 11;

export type StopId = "giris" | "ara1" | "link" | "yorum" | "sahte" | "ara2" | "iade" | "fiyat" | "ara3" | "karar" | "son";

/** Her metnin göründüğü pencere: pencereler birbirine değmez. */
export const STOPS: { id: StopId; u: number; half: number }[] = [
  { id: "giris", u: 0, half: 0.4 },
  { id: "ara1", u: 0.9, half: 0.32 },
  { id: "link", u: 1.75, half: 0.38 },
  { id: "yorum", u: 3.05, half: 0.42 },
  { id: "sahte", u: 4.5, half: 0.42 },
  { id: "ara2", u: 5.5, half: 0.32 },
  { id: "iade", u: 6.45, half: 0.42 },
  { id: "fiyat", u: 7.8, half: 0.4 },
  { id: "ara3", u: 8.75, half: 0.32 },
  { id: "karar", u: 9.7, half: 0.36 },
  { id: "son", u: U_END, half: 0.5 },
];

/** Notların dizildiği düzenler: 0 girdap … 7 sakin tarla */
export const STATE_U = [0, 1.75, 3.05, 4.5, 6.45, 7.8, 9.7, 11];

/** Sahnelerin dünyadaki yeri */
export const C: V3[] = [
  [0, 0, 0],
  [0, 0, 0],
  [26, -4, -52],
  [22, -36, -78],
  [24, -66, -84],
  [24, -66, -138],
  [24, -42, -196],
  [24, -72, -262],
];

export type View = { pos: V3; look: V3; fov: number; sx: number; sy: number };
type Key = View & { u: number };

const at = (c: V3, x: number, y: number, z: number): V3 => [c[0] + x, c[1] + y, c[2] + z];

export function cameraKeys(aspect: number): Key[] {
  const tall = aspect < 0.85;
  // Dar yatay ekranlarda nesne metin sütununa girmesin diye kamera geri çekilir
  const m = tall ? 1 : Math.max(1, 1.62 / aspect);
  const f = tall ? 50 : 38;
  const k = (u: number, c: V3, p: V3, l: V3, sx: number, sy: number, fov = f): Key => ({
    u,
    pos: at(c, p[0] * m, p[1] * m, p[2] * m),
    look: at(c, l[0], l[1], l[2]),
    fov,
    sx,
    sy,
  });
  if (tall) {
    return [
      k(0, C[0], [0, 9, 26], [0, 0, 0], 0, 0.46),
      k(0.9, C[0], [0, 3.4, 24], [0, 0, 0], 0, -0.5),
      k(1.75, C[1], [1.4, 1.4, 24], [0, 0, 0], 0, 0.45),
      k(3.05, C[2], [0, 0, 16], [0, 0, -20], 0, 0),
      k(4.5, C[3], [0, 11, 32], [0, 0, 0], 0, 0.52),
      k(5.5, C[3], [2, -9, 24], [1, -22, 0], 0, 0),
      k(6.45, C[4], [0, 27, 21], [0, 0, 0], 0, 0.42),
      k(7.8, C[5], [0, 15, 78], [0, 11.5, 0], 0, -0.16),
      k(8.75, C[5], [0, 21, 22], [0, 24, -58], 0, -0.1),
      k(9.7, C[6], [0, 0, 34], [0, 0, 0], 0, 0.3),
      k(U_END, C[7], [0, 8.5, 32], [0, 4, -24], 0, -0.3),
    ];
  }
  return [
    k(0, C[0], [0, 7.6, 24], [0, 0, 0], 0.36, 0),
    k(0.9, C[0], [0, 2.6, 17], [0, 0, 0], 0, -0.52),
    k(1.75, C[1], [1.6, 1.6, 18.2], [0, 0, 0], 0.2, 0),
    k(3.05, C[2], [0, 0, 14], [0, 0, -20], 0, 0),
    k(4.5, C[3], [0, 10, 29], [0, 0, 0], 0.07, 0.1),
    k(5.5, C[3], [3, -8, 20], [1, -22, 0], 0, 0),
    k(6.45, C[4], [0, 20, 17], [0, 0, 0], 0.3, 0),
    k(7.8, C[5], [0, 15.5, 31], [0, 12, 0], 0, -0.16),
    k(8.75, C[5], [0, 20, 17], [0, 24, -58], 0, -0.1),
    k(9.7, C[6], [0, 0, 30], [0, 0, 0], 0, 0.2),
    k(U_END, C[7], [0, 7.5, 30], [0, 4, -24], 0, -0.34),
  ];
}

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Durakta bekleyen geçiş: iki uçta düz, ortada akıcı */
export const rest = (t: number, pad = 0.16) => {
  const x = clamp((t - pad) / (1 - 2 * pad));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

const spline = (a: number, b: number, c: number, d: number, t: number) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
};

export function viewAt(keys: Key[], u: number): View {
  let i = 0;
  while (i < keys.length - 2 && u > keys[i + 1].u) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const e = rest((u - a.u) / (b.u - a.u));
  const p = keys[Math.max(0, i - 1)];
  const n = keys[Math.min(keys.length - 1, i + 2)];
  // Yarı gerilimli eğri: hedefin ötesine savrulmaz
  const mix = (key: "pos" | "look") =>
    [0, 1, 2].map((j) =>
      lerp(lerp(a[key][j], b[key][j], e), spline(p[key][j], a[key][j], b[key][j], n[key][j], e), 0.45),
    ) as V3;
  return {
    pos: mix("pos"),
    look: mix("look"),
    fov: lerp(a.fov, b.fov, e),
    sx: lerp(a.sx, b.sx, e),
    sy: lerp(a.sy, b.sy, e),
  };
}
