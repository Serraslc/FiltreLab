/** Hareketsiz sürümün çizimleri: aynı anlatım, 3B sahne olmadan. */
import { AVERAGE, PRICES } from "./states";

const RETURNED = new Set([3, 8, 14, 17, 22, 29, 31, 36, 40, 45, 52, 54, 59, 63, 68, 71, 77, 82, 86, 91, 97]);

export function ReviewsFigure() {
  return (
    <svg className="sz-fig" viewBox="0 0 620 90" role="img" aria-label="Yorumların yüzde 62'si olumlu">
      {Array.from({ length: 100 }, (_, i) => (
        <rect key={i} x={i * 6.2} y={i < 62 ? 8 : 34} width="4" height="48" rx="1" fill={i < 62 ? "#F4F4F1" : "#6E6F76"} />
      ))}
    </svg>
  );
}

export function ReturnsFigure() {
  return (
    <svg className="sz-fig sz-fig--square" viewBox="0 0 200 200" role="img" aria-label="100 koliden 21'i işaretli">
      {Array.from({ length: 100 }, (_, i) => (
        <rect
          key={i}
          x={(i % 10) * 20 + 2}
          y={Math.floor(i / 10) * 20 + 2}
          width="15"
          height="15"
          rx="1.5"
          fill={RETURNED.has(i) ? "#FFC733" : "#37383E"}
        />
      ))}
    </svg>
  );
}

export function PricesFigure() {
  const h = (p: number) => (p / 2847) * 170;
  return (
    <svg className="sz-fig" viewBox="0 0 620 200" role="img" aria-label="Beş ürünün fiyatı ve 2.497 liralık ortalama">
      {PRICES.map((p, i) => (
        <g key={p}>
          <rect x={30 + i * 120} y={190 - h(p)} width="70" height={h(p)} fill="#8E8F96" />
          {p === 2847 && <rect x={30 + i * 120} y={190 - h(p)} width="70" height={h(p) - h(AVERAGE)} fill="#FFC733" />}
        </g>
      ))}
      <line x1="0" x2="620" y1={190 - h(AVERAGE)} y2={190 - h(AVERAGE)} stroke="#F4F4F1" strokeWidth="1.5" />
    </svg>
  );
}
