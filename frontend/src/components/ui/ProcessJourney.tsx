"use client";

/**
 * Açılış sayfasının devamı: 6 adım, 6 farklı sahne.
 * Veriler tek bir örnek ürüne (Stellar X2) aittir; API çağrısı yoktur.
 */

import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import Image from "next/image";
import { useRef, useState } from "react";
import { IMG, StepFive, StepFour, StepLabel, StepSix } from "./JourneyScenes";

/* ── 1. Linki tanıma: ürünler arka arkaya açılır ───────────── */
const SHOTS = [
  { word: "KAMERA", file: "kamera", slug: "sipsak-kamera", from: "inset(45% 0% 0% 0%)", pos: "mn-shot--a" },
  { word: "GÖZLÜK", file: "gozluk", slug: "gunes-gozlugu", from: "inset(0% 100% 0% 0%)", pos: "mn-shot--b" },
  { word: "ÇANTA", file: "canta", slug: "sirt-cantasi", from: "inset(0% 0% 100% 0%)", pos: "mn-shot--c" },
  { word: "SAAT", file: "saat", slug: "akilli-saat", from: "inset(50% 0% 50% 0%)", pos: "mn-shot--d" },
  { word: "LAPTOP", file: "laptop", slug: "laptop-14-inc", from: "inset(0% 0% 0% 100%)", pos: "mn-shot--e" },
  { word: "TELEFON", file: "telefon", slug: "akilli-telefon", from: "inset(0% 50% 0% 50%)", pos: "mn-shot--f" },
];
const FINAL_SHOT = { word: "KULAKLIK", slug: "stellar-x2-kulaklik" };
const SLOT = 0.1;

function Shot({ index, progress }: { index: number; progress: MotionValue<number> }) {
  const shot = SHOTS[index];
  const range = [index * SLOT, (index + 0.85) * SLOT];
  const clipPath = useTransform(progress, range, [shot.from, "inset(0% 0% 0% 0%)"]);
  const scale = useTransform(progress, range, [1.3, 1]);
  return (
    <motion.div className={`mn-shot ${shot.pos}`} style={{ clipPath }}>
      <motion.div className="mn-shot__img" style={{ scale }}>
        <Image src={`${IMG}/${shot.file}.jpg`} alt="" fill sizes="(max-width: 767px) 80vw, 40vw" loading="eager" />
      </motion.div>
    </motion.div>
  );
}

function StepOne() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const end = useMotionValue(1);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  // Fonksiyonla türetmek, clip-path'in tarayıcının yerel zaman çizelgesine geçip
  // sahnenin gerisinde kalmasını önler.
  const tracked = useTransform(() => scrollYProgress.get());
  const progress = reduced ? end : tracked;

  const [index, setIndex] = useState(0);
  const [onPhoto, setOnPhoto] = useState(false);
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    // Kelime, kendi görseli belirmeye başladıktan sonra değişir
    setIndex(Math.max(0, Math.min(SHOTS.length, Math.floor(p / SLOT - 0.35))));
    setOnPhoto(p > 0.8);
  });
  const shown = (reduced ? undefined : SHOTS[index]) ?? FINAL_SHOT;

  const clipPath = useTransform(
    progress,
    [0.6, 0.66, 0.82],
    ["inset(37% 34% 63% 34%)", "inset(9% 34% 36% 34%)", "inset(0% 0% 0% 0%)"],
  );
  const scale = useTransform(progress, [0.6, 0.86], [1.35, 1]);
  const textOpacity = useTransform(progress, [0.8, 0.88], [0, 1]);
  const textY = useTransform(progress, [0.8, 0.9], [50, 0]);

  return (
    <section ref={ref} className="mn-recognise">
      <div className="mn-pin">
        <StepLabel n={1} onPhoto={reduced || onPhoto}>Linki tanıma</StepLabel>
        <p key={shown.word} className="mn-display mn-recognise__word" aria-hidden="true">
          <b style={{ fontSize: `min(${96 / shown.word.length}vw, 32vh)` }}>{shown.word}</b>
        </p>
        {SHOTS.map((shot, i) => (
          <Shot key={shot.file} index={i} progress={progress} />
        ))}
        <motion.div className="mn-shot mn-shot--full" style={{ clipPath }}>
          <motion.div className="mn-shot__img" style={{ scale }}>
            <Image src={`${IMG}/kulaklik-genis.jpg`} alt="Sarı zeminde siyah kulaklık" fill sizes="100vw" />
          </motion.div>
          <motion.div className="mn-recognise__text" style={{ opacity: textOpacity, y: textY }}>
            <h2 className="mn-display">
              Linki
              <br />
              tanıyoruz
            </h2>
            <p>
              Hangi ürün olursa olsun yapıştırdığınız linki okur; adını, markasını, fiyatını ve
              satıcısını çıkarırız.
            </p>
            <p className="mn-label">Örnek analiz: Stellar X2, 2.847 ₺</p>
          </motion.div>
        </motion.div>
        <p className="mn-urlbar" aria-hidden="true">
          <span className="mn-blink" />
          trendyol.com/<b key={shown.slug}>{shown.slug}</b>
        </p>
      </div>
    </section>
  );
}

/* ── 2. Yorum analizi: zıt yönde akan şeritler ─────────────── */
type Review = { mood: "good" | "mid" | "bad"; text: string };
const REVIEWS: Review[][] = [
  [
    { mood: "good", text: "Uzun yolculuğu kurtardı." },
    { mood: "bad", text: "Pil ömrü reklamdaki gibi değil." },
    { mood: "good", text: "Ses kalitesi bu fiyata harika." },
    { mood: "mid", text: "Mikrofon yeterli, fazlası değil." },
    { mood: "good", text: "Kulağı hiç yormuyor." },
  ],
  [
    { mood: "bad", text: "Boyası birkaç haftada soyuldu." },
    { mood: "good", text: "Tam aradığım ürün." },
    { mood: "good", text: "Kargo iki günde geldi." },
    { mood: "mid", text: "Fiyatına göre iyi ama premium değil." },
    { mood: "good", text: "Eşime de aynısını aldım." },
  ],
  [
    { mood: "good", text: "Metroda dışarıyı duymuyorum." },
    { mood: "good", text: "Kutusu bile özenliydi." },
    { mood: "bad", text: "Gürültü engelleme çalışmadı, iade ettim." },
    { mood: "good", text: "Üç aydır her gün kullanıyorum." },
    { mood: "mid", text: "Rengi fotoğraftan biraz koyu." },
  ],
];

function ReviewRow({ row, index, progress }: { row: Review[]; index: number; progress: MotionValue<number> }) {
  const x = useTransform(progress, [0, 1], index % 2 ? ["-42%", "-8%"] : ["-4%", "-38%"]);
  return (
    <motion.ul className="mn-reviews__row" style={{ x }}>
      {[...row, ...row].map((r, i) => (
        <li key={i} data-mood={r.mood} aria-hidden={i >= row.length || undefined}>
          {r.text}
        </li>
      ))}
    </motion.ul>
  );
}

function StepTwo() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const still = useMotionValue(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  return (
    <section ref={ref} className="mn-reviews on-ink">
      <StepLabel n={2}>Yorum analizi</StepLabel>
      <div className="mn-split">
        <h2 className="mn-display mn-h">Yorumları süzüyoruz</h2>
        <p className="mn-lead">
          Örnek üründe 4.127 yorum okundu ve duygusuna göre ayrıldı. Yorumların %62&apos;si olumlu.
        </p>
      </div>
      <div className="mn-reviews__rows">
        {REVIEWS.map((row, i) => (
          <ReviewRow key={i} row={row} index={i} progress={reduced ? still : scrollYProgress} />
        ))}
      </div>
      <p className="mn-reviews__key">
        <span data-mood="good">Olumlu</span>
        <span data-mood="mid">Nötr</span>
        <span data-mood="bad">Olumsuz</span>
      </p>
    </section>
  );
}

/* ── 3. Sahte yorum: her sahte farklı bir izden yakalanır ──── */
const CARDS: { text: string; clue?: string }[] = [
  { text: "Sesi temiz, bası biraz az." },
  { text: "Mükemmel ürün, herkese tavsiye ederim.", clue: "Kalıplaşmış ifade" },
  { text: "Gözlükle takınca sıkıyor." },
  { text: "İki cihaza aynı anda bağlanıyor." },
  { text: "Süper!!!", clue: "Tek kelimelik övgü" },
  { text: "Şarjı dört gün gitti." },
  { text: "Kabı çantada yer kaplıyor." },
  { text: "Henüz açmadım ama kalitesi harika.", clue: "Kullanım deneyimi yok" },
  { text: "Spor yaparken düşmedi." },
  { text: "Siyahı parmak izi tutuyor." },
  { text: "Uygulaması Türkçe değil." },
  { text: "Beş yıldız, beş yıldız, beş yıldız.", clue: "Yalnızca puan şişiriyor" },
];
const FAKES = CARDS.flatMap((card, i) => (card.clue ? [i] : []));

function StepThree() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [count, setCount] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    setCount(Math.max(0, Math.min(FAKES.length, Math.floor((p - 0.05) / 0.17))));
  });
  const caught = reduced ? FAKES.length : count;
  return (
    <section ref={ref} className="mn-bots">
      <div className="mn-pin">
        <StepLabel n={3}>Sahte yorum kontrolü</StepLabel>
        <div className="mn-bots__grid">
          <div className="mn-bots__text">
            <h2 className="mn-display mn-h">Sahteleri yakalıyoruz</h2>
            <p className="mn-lead">
              Kalıp övgüler, tek kelimelik yorumlar, kullanım izi taşımayan beş yıldızlar: sahte
              yorum kendini böyle belli eder. Örnek üründe yorumların %34&apos;ü elendi.
            </p>
            <p className="mn-bots__count">
              <b>{caught}</b> sahte yorum yakalandı
            </p>
          </div>
          <ul className="mn-bots__cards">
            {CARDS.map(({ text, clue }, i) => {
              const isCaught = clue !== undefined && FAKES.indexOf(i) < caught;
              return (
                <li key={text} className={isCaught ? "is-caught" : undefined}>
                  <span>{text}</span>
                  {isCaught && <em>{clue}</em>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function ProcessJourney() {
  return (
    <>
      <StepOne />
      <StepTwo />
      <StepThree />
      <StepFour />
      <StepFive />
      <StepSix />
    </>
  );
}
