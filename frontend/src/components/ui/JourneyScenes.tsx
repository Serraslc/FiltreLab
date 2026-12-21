"use client";

/** 4, 5 ve 6. adım sahneleri: iade, fiyat, karar. */

import { motion } from "framer-motion";
import { Package, Undo2 } from "lucide-react";
import { useState, type CSSProperties } from "react";

export const IMG = "/images/urunler";

export function StepLabel({ n, onPhoto, children }: { n: number; onPhoto?: boolean; children: string }) {
  return (
    <p className={`mn-label mn-steplabel${onPhoto ? " is-on-photo" : ""}`}>
      <span>{n}/6</span>
      {children}
    </p>
  );
}

/* ── 4. İade riski: 100 paketten 21'i geri döner ───────────── */
const RETURNED = new Set([3, 8, 14, 17, 22, 29, 31, 36, 40, 45, 52, 54, 59, 63, 68, 71, 77, 82, 86, 91, 97]);

export function StepFour() {
  return (
    <section className="mn-returns on-ink">
      <StepLabel n={4}>İade riski</StepLabel>
      <div className="mn-returns__head">
        <p className="mn-display mn-returns__num">%21</p>
        <div>
          <h2 className="mn-title">Her 100 paketten 21&apos;i geri dönüyor</h2>
          <p className="mn-lead">
            Örnek üründe iade oranı, %14 olan kategori ortalamasının üzerinde. Nedenlerini de
            yorumlardan çıkarırız.
          </p>
        </div>
      </div>
      <motion.div
        className="mn-returns__grid"
        initial="off"
        whileInView="on"
        viewport={{ once: true, amount: 0.35 }}
        aria-hidden="true"
      >
        {Array.from({ length: 100 }, (_, i) => {
          const back = RETURNED.has(i);
          return (
            <motion.span
              key={i}
              className={back ? "is-back" : undefined}
              variants={
                back
                  ? {
                      off: { opacity: 0.3, rotateY: 180 },
                      on: { opacity: 1, rotateY: 0, transition: { delay: 0.3 + i * 0.012, duration: 0.6 } },
                    }
                  : { off: { opacity: 0.3 }, on: { opacity: 0.5, transition: { delay: i * 0.006 } } }
              }
            >
              {back ? <Undo2 /> : <Package />}
            </motion.span>
          );
        })}
      </motion.div>
    </section>
  );
}

/* ── 5. Fiyat: etiketler ipte gerçek fiyat sırasıyla asılı ──── */
const OFFERS = [
  { name: "Alternatif A", price: 2399, drop: 50 },
  { name: "Alternatif B", price: 2449, drop: 175 },
  { name: "Alternatif C", price: 2499, drop: 300 },
  { name: "Alternatif D", price: 2641, drop: 90 },
  { name: "Stellar X2", price: 2847, drop: 150, own: true },
];
const AVERAGE = 2497;
const tl = (n: number) => `${n.toLocaleString("tr-TR")} ₺`;
/** İpin iki ucu 2.300 ve 2.950 ₺; konum fiyatla doğru orantılı. */
const position = (price: number) => `${(((price - 2300) / 650) * 100).toFixed(2)}%`;

export function StepFive() {
  const span = { "--from": position(AVERAGE), "--to": position(2847) } as CSSProperties;
  return (
    <section className="mn-prices">
      <StepLabel n={5}>Fiyat karşılaştırması</StepLabel>
      <div className="mn-split">
        <h2 className="mn-display mn-h">Fiyatı kıyaslıyoruz</h2>
        <p className="mn-lead">
          Benzer ürünleri fiyat sırasıyla ipe asarız. Etiket ipin sonuna ne kadar yakınsa ürün o
          kadar pahalıdır.
        </p>
      </div>
      <motion.div
        className="mn-line"
        style={span}
        initial="off"
        whileInView="on"
        viewport={{ once: true, amount: 0.4 }}
      >
        <div className="mn-line__rope" />
        <motion.div
          className="mn-line__gap"
          variants={{ off: { scale: 0 }, on: { scale: 1, transition: { delay: 0.9, duration: 0.9, ease: [0.19, 1, 0.22, 1] } } }}
        />
        <div className="mn-line__avg" />
        <p className="mn-line__note mn-line__note--avg">
          Ortalama <b>{tl(AVERAGE)}</b>
        </p>
        <p className="mn-line__note mn-line__note--gap">
          <b>{tl(2847 - AVERAGE)} fark</b>, ortalamadan %14 pahalı
        </p>
        <ul>
          {OFFERS.map((o, i) => (
            <li
              key={o.name}
              className={o.own ? "is-own" : undefined}
              style={{ "--x": position(o.price), "--drop": `${o.drop}px` } as CSSProperties}
            >
              <motion.div
                className="mn-line__swing"
                variants={{
                  off: { rotate: 0, opacity: 0 },
                  on: {
                    opacity: 1,
                    rotate: [16, -10, 6, -3, 1, 0],
                    transition: { delay: i * 0.12, duration: 2.6, ease: "easeInOut", opacity: { delay: i * 0.12, duration: 0.2 } },
                  },
                }}
              >
                <div className="mn-line__string" />
                <div className="mn-line__tag">
                  <span>{o.name}</span>
                  <strong>{tl(o.price)}</strong>
                </div>
              </motion.div>
            </li>
          ))}
        </ul>
      </motion.div>
    </section>
  );
}

/* ── 6. Karar: dokunulan panel açılır ──────────────────────── */
const VERDICTS = [
  {
    key: "buy",
    name: "Alınabilir",
    why: "Bunu seçmedik. İade oranı kategori ortalamasının üzerinde ve yorumların üçte biri sahte çıktı.",
  },
  {
    key: "caution",
    name: "Dikkatli incele",
    why: "Kararımız bu. Ses kalitesi beğeniliyor, ama boya soyulması ve pil şikayetleri tekrar ediyor. Almadan önce son yorumlara bakın.",
  },
  {
    key: "wait",
    name: "Bekle",
    why: "Bunu da seçmedik. Fiyat ortalamanın üzerinde, yine de beklemenizi gerektirecek kadar büyük bir sorun yok.",
  },
];

export function StepSix() {
  const [open, setOpen] = useState(1);
  return (
    <section className="mn-verdict on-ink">
      <StepLabel n={6}>Nihai karar</StepLabel>
      <div className="mn-split">
        <h2 className="mn-display mn-h">Tek karar veriyoruz</h2>
        <p className="mn-lead">
          Bütün sinyaller tek cevapta birleşir. Diğer panellere dokunun, neden seçmediğimizi görün.
        </p>
      </div>
      <div className="mn-verdict__panels">
        {VERDICTS.map((v, i) => (
          <button
            key={v.key}
            type="button"
            data-verdict={v.key}
            aria-expanded={open === i}
            onClick={() => setOpen(i)}
          >
            <strong>{v.name}</strong>
            <span aria-hidden={open !== i}>{v.why}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
