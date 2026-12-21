/** Açılış sayfasındaki örnek veriler. Hepsi tek bir örnek ürüne (Stellar X2) aittir. */

/** Notların üstünde yazan yorumlar ve yıldızları */
export const SLIP_TEXTS: [string, number][] = [
  ["Uzun yolculuğu kurtardı.", 5],
  ["Pil ömrü reklamdaki gibi değil.", 2],
  ["Ses kalitesi bu fiyata harika.", 5],
  ["Mikrofon yeterli, fazlası değil.", 3],
  ["Kulağı hiç yormuyor.", 5],
  ["Boyası birkaç haftada soyuldu.", 1],
  ["Tam aradığım ürün.", 5],
  ["Kargo iki günde geldi.", 5],
  ["Fiyatına göre iyi ama premium değil.", 3],
  ["Eşime de aynısını aldım.", 5],
  ["Metroda dışarıyı duymuyorum.", 5],
  ["Kutusu bile özenliydi.", 5],
  ["Gürültü engelleme çalışmadı, iade ettim.", 1],
  ["Üç aydır her gün kullanıyorum.", 5],
  ["Rengi fotoğraftan biraz koyu.", 3],
  ["Sesi temiz, bası biraz az.", 4],
  ["Gözlükle takınca sıkıyor.", 2],
  ["İki cihaza aynı anda bağlanıyor.", 5],
  ["Şarjı dört gün gitti.", 5],
  ["Kabı çantada yer kaplıyor.", 3],
  ["Spor yaparken düşmedi.", 4],
  ["Siyahı parmak izi tutuyor.", 3],
  ["Uygulaması Türkçe değil.", 2],
  ["Toplantılarda işimi görüyor.", 4],
  ["Süper!!!", 5],
  ["Mükemmel ürün, herkese tavsiye ederim.", 5],
  ["Henüz açmadım ama kalitesi harika.", 5],
  ["Beş yıldız, beş yıldız, beş yıldız.", 5],
  ["Tuşlara alışmak zaman aldı.", 3],
  ["Babama aldım, çok sevdi.", 5],
];

export const FACTS = [
  { name: "Ürün", value: "Stellar X2 kulaklık" },
  { name: "Marka", value: "Stellar" },
  { name: "Fiyat", value: "2.847 ₺" },
  { name: "Yorum sayısı", value: "4.127" },
];

export const CLUES = [
  { text: "Mükemmel ürün, herkese tavsiye ederim.", clue: "Her ürüne yazılabilecek kalıp cümle" },
  { text: "Süper!!!", clue: "Tek kelimelik övgü" },
  { text: "Henüz açmadım ama kalitesi harika.", clue: "Ürün kullanılmadan yazılmış" },
  { text: "Beş yıldız, beş yıldız, beş yıldız.", clue: "Bilgi yok, yalnızca puan var" },
];

export const OFFERS = [
  { name: "Alternatif A", short: "A", price: "2.399 ₺" },
  { name: "Alternatif B", short: "B", price: "2.449 ₺" },
  { name: "Alternatif C", short: "C", price: "2.499 ₺" },
  { name: "Alternatif D", short: "D", price: "2.641 ₺" },
  { name: "Stellar X2", short: "X2", price: "2.847 ₺", own: true },
];

export type Rgb = [number, number, number];

export const VERDICTS: { key: string; name: string; color: Rgb; why: string }[] = [
  {
    key: "buy",
    name: "Alınabilir",
    color: [0.5, 0.79, 0.64],
    why: "Örnek üründe bu çıkmadı. İade oranı kategori ortalamasının üzerinde ve şüpheli yorum oranı yüksek.",
  },
  {
    key: "caution",
    name: "Dikkatli incele",
    color: [0.92, 0.63, 0.42],
    why: "Örnek ürünün sonucu bu. Ses kalitesi beğeniliyor, ama pil ve boya şikayetleri tekrar ediyor.",
  },
  {
    key: "wait",
    name: "Bekle",
    color: [0.56, 0.71, 0.85],
    why: "Örnek üründe bu da çıkmadı. Fiyat ortalamanın üzerinde, yine de beklemeyi gerektirecek kadar büyük bir sorun yok.",
  },
];

/** Alt çubukta yazan durak adları */
export const STOP_NAMES: Record<string, [string, string]> = {
  giris: ["", "Giriş"],
  ara1: ["", "Giriş"],
  link: ["1 / 6", "Ürünü tanıma"],
  yorum: ["2 / 6", "Yorumlar"],
  sahte: ["3 / 6", "Şüpheli yorum"],
  ara2: ["3 / 6", "Şüpheli yorum"],
  iade: ["4 / 6", "İade riski"],
  fiyat: ["5 / 6", "Fiyat"],
  ara3: ["5 / 6", "Fiyat"],
  karar: ["6 / 6", "Karar"],
  son: ["", "Sıra sizde"],
};
