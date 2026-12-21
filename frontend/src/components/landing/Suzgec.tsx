"use client";

/**
 * FiltreLAB açılış sayfası: "Süzgeç".
 * Binlerce yorum notu bir filtreden geçer, geriye tek karar kalır.
 * Metinler tek kaynaktan gelir: 3B sahne açıksa sahneye yerleşir, kapalıysa normal akışta okunur.
 */
import { ArrowLeft, ArrowRight, Link2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type FocusEvent, type ReactNode } from "react";
import { AuthModal } from "@/components/ui/AuthModal";
import { CLUES, FACTS, OFFERS, STOP_NAMES, VERDICTS } from "./copy";
import { PricesFigure, ReturnsFigure, ReviewsFigure } from "./Figures";
import { inter, serif } from "./fonts";
import type { StopId } from "./journey";
import type { SuzgecScene } from "./scene";

const noop = () => () => undefined;
let canDraw: boolean | null = null;
function detect() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (canDraw === null) {
    const gl = document.createElement("canvas").getContext("webgl2");
    canDraw = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return canDraw;
}

/** Satır satır maskeden yükselen başlık; ikinci ses italik ve gri */
function Lines({ a, b }: { a: string[]; b?: string[] }) {
  const row = (text: string, i: number, it = false) => (
    <span className={`sz-ln${it ? " is-it" : ""}`} key={text} style={{ "--i": i } as CSSProperties}>
      <span>{text} </span>
    </span>
  );
  return (
    <>
      {a.map((t, i) => row(t, i))}
      {b?.map((t, i) => row(t, a.length + i, true))}
    </>
  );
}

function Label({ stop, children }: { stop: StopId; children?: ReactNode }) {
  const [n, name] = STOP_NAMES[stop];
  return (
    <p className="sz-label sz-r">
      {n && <b>{n}</b>}
      <span>{children ?? name}</span>
    </p>
  );
}

const HOSTS: [RegExp, string][] = [
  [/trendyol/i, "Trendyol"],
  [/hepsiburada/i, "Hepsiburada"],
  [/amazon|amzn/i, "Amazon"],
];

function LinkForm({ id, value, onChange, thread }: { id: string; value: string; onChange: (v: string) => void; thread?: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [empty, setEmpty] = useState(false);
  const host = HOSTS.find(([re]) => re.test(value))?.[1];
  return (
    <form
      className="sz-form sz-r"
      data-thread-start={thread || undefined}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const url = value.trim();
        if (!url) {
          setEmpty(true);
          input.current?.focus();
          return;
        }
        router.push(`/dashboard?url=${encodeURIComponent(url)}`);
      }}
    >
      <div className="sz-form__box">
        <Link2 aria-hidden="true" />
        <label className="sr-only" htmlFor={id}>
          Ürün linki
        </label>
        <input
          ref={input}
          id={id}
          type="url"
          inputMode="url"
          autoComplete="off"
          value={value}
          placeholder="Ürün linkini yapıştırın"
          aria-describedby={`${id}-not`}
          onChange={(e) => {
            setEmpty(false);
            onChange(e.target.value);
          }}
        />
        <button type="submit" className="sz-pill">
          Analiz et
          <ArrowRight aria-hidden="true" />
        </button>
      </div>
      <p id={`${id}-not`} className="sz-form__note" role="status">
        {empty ? "Önce bir ürün linki yapıştırın." : host ? `${host} linki tanındı.` : "Trendyol, Hepsiburada ve Amazon linkleri"}
      </p>
    </form>
  );
}

function Hud({ stop, step, fly }: { stop: StopId; step: (d: 1 | -1) => void; fly: (id: StopId) => void }) {
  const [n, name] = STOP_NAMES[stop];
  const at = Number(n[0] ?? 0) - 1;
  const hidden = stop === "giris";
  return (
    <nav className="sz-hud" aria-label="Sahneler" data-hidden={hidden || undefined}>
      <div className="sz-hud__left">
        <button type="button" onClick={() => step(-1)} aria-label="Önceki sahne">
          <ArrowLeft aria-hidden="true" />
        </button>
        <button type="button" onClick={() => step(1)} aria-label="Sonraki sahne">
          <ArrowRight aria-hidden="true" />
        </button>
        {/* Küçük süzgeç: her adımda biraz daralır */}
        <svg viewBox="0 0 112 30" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <line key={i} x1={6 + i * 18} x2={6 + i * 18} y1={2 + i * 2.1} y2={28 - i * 2.1} data-on={i === at || undefined} />
          ))}
        </svg>
        <p className="sz-label" aria-live="polite">
          {n && <b>{n}</b>}
          <span>{name}</span>
        </p>
      </div>
      {stop !== "son" && (
        <button type="button" className="sz-hud__link" onClick={() => fly("son")}>
          Link yapıştır
        </button>
      )}
    </nav>
  );
}

export function Suzgec() {
  const moving = useSyncExternalStore(noop, detect, () => false);
  const [failed, setFailed] = useState(false);
  const live = moving && !failed;

  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const scene = useRef<SuzgecScene | null>(null);
  const [ready, setReady] = useState(false);
  const [stop, setStop] = useState<StopId>("giris");
  const [verdict, setVerdict] = useState(1);
  const [url, setUrl] = useState("");
  const [auth, setAuth] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const param = new URLSearchParams(window.location.search).get("url");
      if (param) setUrl(param);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!live) return;
    let off = false;
    const fonts = Promise.race([
      Promise.all([document.fonts.load(`500 27px ${inter.style.fontFamily}`, "ığşİ"), document.fonts.load(`400 80px ${serif.style.fontFamily}`, "ığşİ")]),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
    void Promise.all([import("./scene"), fonts])
      .then(([mod]) => {
        if (off || !root.current || !canvas.current || !track.current) return;
        scene.current = new mod.SuzgecScene({
          root: root.current,
          canvas: canvas.current,
          track: track.current,
          onStop: setStop,
          onReady: () => setReady(true),
          onFail: () => setFailed(true),
        });
      })
      .catch(() => setFailed(true));
    return () => {
      off = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [live]);

  // Klavyeyle görünmeyen bir sahnedeki düğmeye gelinirse kamera oraya gider
  const onFocus = (e: FocusEvent<HTMLElement>) => {
    const sec = (e.target as HTMLElement).closest<HTMLElement>("[data-stop]");
    if (scene.current && sec && !sec.hasAttribute("data-on")) scene.current.flyTo(sec.dataset.stop as StopId);
  };

  const choose = (i: number) => {
    setVerdict(i);
    scene.current?.setVerdict(VERDICTS[i].color);
  };

  return (
    <div
      ref={root}
      className={`sz-root ${serif.variable} ${inter.variable}`}
      data-live={live || undefined}
      data-ready={ready || undefined}
    >
      {live && <canvas key="gl" ref={canvas} className="sz-canvas" aria-hidden="true" />}
      <div ref={track} className="sz-track" onFocus={onFocus}>
        <section data-stop="giris" className="sz-stop sz-giris" data-on={live ? undefined : ""}>
          <div className="sz-col sz-col--wide" data-clear>
            <p className="sz-label sz-r">Akıllı alışveriş asistanı</p>
            <h1 className="sz-h1">
              <Lines a={["Binlerce yorum."]} b={["Tek karar."]} />
            </h1>
            <p className="sz-text sz-r">
              Bir ürün linki yapıştırın. Yorumlarını, iade riskini ve fiyatını inceleyelim, size tek bir cevap verelim.
            </p>
            <LinkForm id="link-giris" value={url} onChange={setUrl} thread />
          </div>
          <Image className="sz-calm sz-photo" src="/images/urunler/kulaklik-genis.jpg" alt="Örnek ürün: siyah kulaklık" width={1000} height={625} />
          {live && (
            <p className="sz-cue" aria-hidden="true" data-clear>
              <i />
              Kaydırın, birlikte süzelim
            </p>
          )}
        </section>

        <section data-stop="ara1" className="sz-stop sz-beat">
          <div data-clear>
            <h2>
              <Lines a={["Yıldızlar her şeyi söylemez."]} b={["Asıl hikâye yorumların içinde."]} />
            </h2>
          </div>
        </section>

        <section data-stop="link" className="sz-stop sz-link">
          <svg className="sz-leads" aria-hidden="true" />
          <div className="sz-col" data-clear>
            <Label stop="link" />
            <h2 className="sz-h2">
              <Lines a={["Linkten ürünü", "tanıyoruz."]} />
            </h2>
            <p className="sz-text sz-r">Yapıştırdığınız sayfadan ürünün adını, markasını, fiyatını ve yorumlarını okuruz.</p>
            <p className="sz-note sz-r">Buradan sonrası örnek analizdir.</p>
          </div>
          <dl className="sz-facts" data-clear>
            {FACTS.map((f, i) => (
              <div key={f.name} className="sz-r" style={{ "--i": i + 1 } as CSSProperties} data-lead="sun" data-at={[42, 15, -13, -40][i]}>
                <dt>{f.name}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section data-stop="yorum" className="sz-stop sz-yorum">
          <div className="sz-mid" data-clear>
            <p className="sz-stat sz-r">
              <b>2.559</b> olumlu yorum
            </p>
            <Label stop="yorum" />
            <h2 className="sz-h2">
              <Lines a={["Yorumları okuyup ayırıyoruz."]} />
            </h2>
            <p className="sz-text sz-r">Örnek analiz: 4.127 yorumun %62&apos;si olumlu. Kalanlarda en çok pil ömrü ve boya konuşuluyor.</p>
            <p className="sz-stat is-low sz-r">
              <b>1.568</b> nötr ve olumsuz yorum
            </p>
          </div>
          <div className="sz-calm">
            <ReviewsFigure />
          </div>
        </section>

        <section data-stop="sahte" className="sz-stop sz-sahte">
          <svg className="sz-leads" aria-hidden="true" />
          <div className="sz-col" data-clear>
            <Label stop="sahte" />
            <h2 className="sz-h2">
              <Lines a={["Şüpheli yorum", "riskini", "ölçüyoruz."]} />
            </h2>
            <p className="sz-text sz-r">
              Yorumlarda sahteliği düşündüren izleri ararız. Örnek analizde şüpheli yorum oranı <b>%34</b>. Oran yükseldikçe ürüne daha
              temkinli yaklaşırız.
            </p>
          </div>
          <ul className="sz-clues" data-clear aria-label="Şüphe uyandıran izler">
            {CLUES.map((c, i) => (
              <li key={c.text} className="sz-r" style={{ "--i": i + 1 } as CSSProperties} data-lead="pin" data-at={i}>
                <q>{c.text}</q>
                <span>{c.clue}</span>
              </li>
            ))}
          </ul>
        </section>

        <section data-stop="ara2" className="sz-stop sz-beat">
          <div data-clear>
            <h2>
              <Lines a={["Beğenilen ürün de", "geri dönebilir."]} b={["İadelere ayrıca bakarız."]} />
            </h2>
          </div>
        </section>

        <section data-stop="iade" className="sz-stop sz-iade">
          <div className="sz-col" data-clear>
            <Label stop="iade" />
            <p className="sz-big sz-r">%21</p>
            <h2 className="sz-h2 is-small">
              <Lines a={["Her 100 koliden", "21'i geri dönüyor."]} />
            </h2>
            <p className="sz-text sz-r">Örnek üründe iade oranı, %14 olan kategori ortalamasının üzerinde.</p>
            <div className="sz-compare sz-r" aria-hidden="true">
              <span style={{ width: "100%" }}>Bu ürün %21</span>
              <span style={{ width: "66.6%" }}>Kategori %14</span>
            </div>
          </div>
          <div className="sz-calm">
            <ReturnsFigure />
          </div>
        </section>

        <section data-stop="fiyat" className="sz-stop sz-fiyat">
          <div className="sz-head" data-clear>
            <div>
              <Label stop="fiyat" />
              <h2 className="sz-h2">
                <Lines a={["Fiyatı benzerleriyle", "kıyaslıyoruz."]} />
              </h2>
            </div>
            <p className="sz-text sz-r">
              Kule ne kadar yüksekse ürün o kadar pahalı. Çizgi, 2.497 ₺ olan ortalama. Örnek ürün bunun <b>350 ₺ üzerinde</b>, yani %14 daha
              pahalı.
            </p>
          </div>
          <ul className="sz-tags">
            {OFFERS.map((o) => (
              <li key={o.name} data-tower data-own={o.own}>
                <span>
                  <i>{o.name}</i>
                  <i aria-hidden="true">{o.short}</i>
                </span>
                <b>{o.price}</b>
              </li>
            ))}
          </ul>
          <div className="sz-calm">
            <PricesFigure />
          </div>
        </section>

        <section data-stop="ara3" className="sz-stop sz-beat">
          <div data-clear>
            <h2>
              <Lines a={["Yorum, risk, iade, fiyat."]} b={["Hepsi tek cevapta buluşur."]} />
            </h2>
          </div>
        </section>

        <section data-stop="karar" className="sz-stop sz-karar">
          <div className="sz-karar__word" data-clear aria-live="polite">
            <Label stop="karar">Örnek sonuç</Label>
            <h2 key={VERDICTS[verdict].key} className="sz-r">
              {VERDICTS[verdict].name}
            </h2>
          </div>
          <div className="sz-karar__foot" data-clear>
            <p className="sz-text sz-r">{VERDICTS[verdict].why}</p>
            <div className="sz-choices sz-r" role="group" aria-label="Üç olası karar">
              {VERDICTS.map((v, i) => (
                <button key={v.key} type="button" className="sz-ghost" data-verdict={v.key} aria-pressed={verdict === i} onClick={() => choose(i)}>
                  {v.name}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section data-stop="son" className="sz-stop sz-son">
          <div className="sz-son__in" data-clear>
            <h2>
              <Lines a={["Bir link girin."]} b={["Kararı görün."]} />
            </h2>
            <LinkForm id="link-son" value={url} onChange={setUrl} />
            <div className="sz-son__more sz-r">
              <span>Analizlerinizi saklamak isterseniz:</span>
              <button type="button" className="sz-ghost" onClick={() => setAuth(true)}>
                Ücretsiz hesap oluştur
              </button>
            </div>
          </div>
        </section>

      </div>
      {live && <Hud stop={stop} step={(d) => scene.current?.step(d)} fly={(id) => scene.current?.flyTo(id)} />}
      <AuthModal isOpen={auth} onClose={() => setAuth(false)} />
    </div>
  );
}
