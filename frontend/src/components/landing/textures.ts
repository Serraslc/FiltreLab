/** Not ve koli yüzeyleri: hepsi canvas'ta çizilir. */
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from "three";
import { SLIP_TEXTS } from "./copy";

export const ATLAS_COLS = 6;
export const ATLAS_ROWS = 5;
const CW = 340;
const CH = 204;

function finish(canvas: HTMLCanvasElement) {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = NoColorSpace;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = 8;
  return tex;
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const q = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
}

export function slipAtlas(font: string) {
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_COLS * CW;
  canvas.height = ATLAS_ROWS * CH;
  const g = canvas.getContext("2d");
  if (!g) return finish(canvas);
  for (let i = 0; i < ATLAS_COLS * ATLAS_ROWS; i++) {
    const [text, stars] = SLIP_TEXTS[i % SLIP_TEXTS.length];
    const x = (i % ATLAS_COLS) * CW;
    const y = Math.floor(i / ATLAS_COLS) * CH;
    g.fillStyle = ["#f4f4f1", "#ecece8", "#f8f8f5"][i % 3];
    g.fillRect(x, y, CW, CH);
    for (let s = 0; s < 5; s++) {
      star(g, x + 38 + s * 29, y + 40, 12);
      g.fillStyle = s < stars ? "#c98a00" : "#cfcfca";
      g.fill();
    }
    g.fillStyle = "#1a1a1e";
    g.font = `500 27px ${font}`;
    const words = text.split(" ");
    let line = "";
    let row = 0;
    for (const word of words) {
      if (g.measureText(`${line} ${word}`).width > CW - 52) {
        g.fillText(line, x + 26, y + 92 + row * 34);
        row++;
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    g.fillText(line, x + 26, y + 92 + row * 34);
    g.fillStyle = "#b5b5b0";
    g.fillRect(x + 26, y + CH - 30, 70 + ((i * 37) % 60), 6);
  }
  return finish(canvas);
}

export function boxTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d");
  if (!g) return finish(canvas);
  g.fillStyle = "#d9b98a";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#b8935f";
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 250);
  g.fillStyle = "#f4f4f1";
  g.fillRect(108, 0, 40, 256);
  g.fillRect(24, 168, 66, 54);
  g.fillStyle = "#6b5636";
  g.fillRect(32, 180, 48, 6);
  g.fillRect(32, 194, 34, 6);
  g.fillRect(32, 208, 42, 6);
  return finish(canvas);
}
