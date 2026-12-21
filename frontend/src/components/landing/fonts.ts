import { Instrument_Serif, Inter } from "next/font/google";

// latin-ext: ş, ğ, İ harfleri için gerekli
export const serif = Instrument_Serif({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--sz-font-serif",
  display: "swap",
});

export const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--sz-font-sans",
  display: "swap",
});
