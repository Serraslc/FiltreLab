"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { StoneColumn } from "./StoneColumn";

const processSteps = [
  { cat: "Ürün bilgisi", name: "Linki tarıyoruz" },
  { cat: "Duygu analizi", name: "Yorumları süzüyoruz" },
  { cat: "Bot tespiti", name: "Sahteleri yakalıyoruz" },
  { cat: "Kullanıcı şikayetleri", name: "İade riskini ölçüyoruz" },
  { cat: "Pazar yeri", name: "Fiyatı karşılaştırıyoruz" },
  { cat: "Tek net sonuç", name: "Kararı açıklıyoruz" },
];

export function HeroWave() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [productUrl, setProductUrl] = useState("");

  // Pre-fill from ?url= query param on mount
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const urlParam = new URLSearchParams(window.location.search).get("url");
      if (urlParam) setProductUrl(urlParam);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleAnalyze = () => {
    const trimmed = productUrl.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }
    router.push(`/dashboard?url=${encodeURIComponent(trimmed)}`);
  };

  return (
    <section className="mn-hero">
      <p className="mn-display mn-hero__word" aria-hidden="true">
        {"FİLTRELAB".split("").map((letter, i) => (
          <span key={i}>
            <b style={{ animationDelay: `${i * 45}ms` }}>{letter}</b>
          </span>
        ))}
      </p>

      <div className="mn-hero__intro">
        <h1>
          Bir link yapıştırın.
          <br />6 adımda net cevap alın.
        </h1>
        <p>
          Trendyol, Hepsiburada ve Amazon&apos;daki ürünün yorumlarını, iade oranını ve fiyatını
          inceleriz. Size tek karar kalır: alın, dikkatli inceleyin ya da bekleyin.
        </p>
        <form
          className="mn-hero__form"
          onSubmit={(e) => {
            e.preventDefault();
            handleAnalyze();
          }}
        >
          <label>
            <span>Ürün linki</span>
            <input
              ref={inputRef}
              type="url"
              value={productUrl}
              onChange={(e) => setProductUrl(e.target.value)}
              placeholder="https://www.trendyol.com/..."
            />
          </label>
          <button type="submit">
            Analiz et
            <ArrowRight className="h-5 w-5" />
          </button>
        </form>
      </div>

      <StoneColumn steps={processSteps} />
    </section>
  );
}
