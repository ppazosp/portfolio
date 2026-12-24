// Everything printed: covers and spines. Real artwork is loaded; what has none
// is typeset here from the title. Sizes are in units of 100 mm.
import * as THREE from 'three';
import type { Read } from './types';

const PX = 400; // texture pixels per unit
const SERIF = "'Geist Serif', Georgia, serif", SANS = "'Geist', system-ui, sans-serif";
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function paint(w: number, h: number, draw: Draw, px = PX) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w * px)); c.height = Math.max(2, Math.round(h * px));
  draw(c.getContext('2d')!, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const images = new Map<string, Promise<HTMLImageElement | null>>();
/** An image, or null if it can't be had; every caller has something to draw instead. */
export const image = (src?: string) => {
  if (!src) return Promise.resolve(null);
  if (!images.has(src)) images.set(src, new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; }));
  return images.get(src)!;
};
export const picture = (img: HTMLImageElement) => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };

function wrap(g: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = []; let l = '';
  for (const w of text.split(' ')) { const n = l ? `${l} ${w}` : w; if (l && g.measureText(n).width > max) { out.push(l); l = w; } else l = n; }
  return [...out, l];
}
/** Set text in the biggest size that fits the box; returns where it ends. */
function set(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, max: number, face: string, lead = 1.08) {
  let size = max, lines: string[] = [];
  for (; size > 8; size -= 2) { g.font = face.replace('$', `${size}px`); lines = wrap(g, text, w); if (lines.length * size * lead <= h && lines.every((l) => g.measureText(l).width <= w)) break; }
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  lines.forEach((l, i) => g.fillText(l, x, y + size * 0.82 + i * size * lead));
  return y + lines.length * size * lead;
}
const cover = (g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
  const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
  g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
};

/** A title running down a spine, with the name at its foot. */
export const spineText = (r: Read, bg: string, ink: string, icon?: HTMLImageElement | null): Draw => (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  let top = h * 0.05;
  if (icon) { const s = Math.min(w * 0.62, h * 0.09); g.imageSmoothingQuality = 'high'; g.drawImage(icon, (w - s) / 2, top, s, s); top += s + h * 0.03; }
  g.translate(w / 2, 0); g.rotate(Math.PI / 2); g.fillStyle = ink; g.textBaseline = 'middle';
  const small = Math.min(w * 0.36, h * 0.034), last = r.by.split(/,| and /)[0].split(' ').at(-1)!;
  g.font = `500 ${small}px ${SANS}`; g.textAlign = 'right'; g.fillText(last, h * 0.95, 0);
  const room = h * 0.95 - g.measureText(last).width - h * 0.04 - top;
  let size = Math.min(w * 0.62, h * 0.08); g.textAlign = 'left';
  do { g.font = `600 ${size}px ${SANS}`; size -= 1; } while (g.measureText(r.title).width > room && size > 9);
  g.fillText(r.title, top, w * 0.02, room);
};

/** First page of a paper. */
export const paperPage = (r: Read): Draw => (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  const m = w * 0.13; g.fillStyle = '#111';
  let y = set(g, r.title, m, h * 0.1, w - m * 2, h * 0.24, w * 0.085, `400 $ ${SERIF}`, 1.12) + h * 0.02;
  g.fillStyle = '#555'; y = set(g, r.by, m, y, w - m * 2, h * 0.08, w * 0.036, `400 $ ${SANS}`, 1.4); y = set(g, String(r.year ?? ''), m, y, w, h * 0.04, w * 0.036, `400 $ ${SANS}`, 1.4) + h * 0.03;
  // greeked body: two columns of grey lines
  g.fillStyle = '#d9d9dc'; const cw = (w - m * 2 - w * 0.05) / 2;
  for (const c of [0, 1]) for (let i = 0, yy = y; yy < h * 0.9; i++, yy += h * 0.0125) g.fillRect(m + c * (cw + w * 0.05), yy, cw * ((i + c * 3) % 9 === 8 ? 0.55 : 1), h * 0.0055);
};

/** Insert for a software case (pages) or a jewel case (audio). */
export const insert = (r: Read, img: HTMLImageElement | null, icon: HTMLImageElement | null): Draw => (g, w, h) => {
  const f = g.createLinearGradient(0, 0, w, h); f.addColorStop(0, '#eceef1'); f.addColorStop(0.55, '#dfe2e6'); f.addColorStop(1, '#c9cdd3');
  g.fillStyle = f; g.fillRect(0, 0, w, h);
  if (img) { cover(g, img, 0, 0, w, h); return; }
  const m = w * 0.1;
  // rings of the item's colour, the way a boxed CD-ROM would have them
  g.save(); g.beginPath(); g.rect(0, h * 0.46, w, h); g.clip(); g.strokeStyle = r.color;
  for (let i = 0; i < 9; i++) { g.globalAlpha = 1 - i * 0.1; g.lineWidth = w * 0.028; g.beginPath(); g.arc(w * 0.72, h * 0.86, w * (0.1 + i * 0.075), 0, Math.PI * 2); g.stroke(); }
  g.restore();
  g.fillStyle = '#101012'; let y = set(g, r.title, m, m, w - m * 2, h * 0.32, w * 0.135, `600 $ ${SANS}`, 1.04);
  g.fillStyle = '#5b5d63'; set(g, r.by, m, y + h * 0.015, w - m * 2, h * 0.08, w * 0.058, `400 $ ${SANS}`);
  if (icon) { g.imageSmoothingQuality = 'high'; g.drawImage(icon, m, h - m - w * 0.12, w * 0.12, w * 0.12); }
};

/** Cardboard VHS sleeve: the thumbnail on top, tape-box stripes below. */
export const sleeve = (r: Read, img: HTMLImageElement | null): Draw => (g, w, h) => {
  g.fillStyle = '#0d0d0f'; g.fillRect(0, 0, w, h);
  const split = h * 0.56; if (img) cover(g, img, 0, 0, w, split);
  const tones = [r.color, '#ffffff', '#9aa1a9']; tones.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, split + i * h * 0.011, w, h * 0.011); });
  const m = w * 0.09; g.fillStyle = '#ffffff'; const y = set(g, r.title, m, split + h * 0.065, w - m * 2, h * 0.24, w * 0.14, `700 $ ${SANS}`, 1.02);
  g.fillStyle = '#b5b8be'; set(g, r.by, m, y + h * 0.012, w - m * 2, h * 0.06, w * 0.068, `400 $ ${SANS}`);
  g.fillStyle = '#ffffff'; g.font = `800 ${w * 0.1}px ${SANS}`; g.textBaseline = 'alphabetic'; g.textAlign = 'right'; g.fillText('VHS', w - m, h - m);
};

/** The playing side of a disc: silver, with the thin fans of colour it throws. */
export const disc: Draw = (g, w) => {
  const c = w / 2, sweep = g.createConicGradient(0.6, c, c), fan = ['#c3c6ca', '#c9c3dd', '#bcd0e2', '#c4dcc9', '#e4dfc0', '#e2c8bd', '#c3c6ca'];
  for (const at of [0.08, 0.58]) fan.forEach((k, i) => sweep.addColorStop(at + i * 0.022, k)); for (const [at, k] of [[0, '#aeb2b7'], [0.38, '#e6e8ea'], [0.5, '#a9adb2'], [0.86, '#eceef0'], [1, '#aeb2b7']] as const) sweep.addColorStop(at, k);
  g.fillStyle = sweep; g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.moveTo(c * 1.13, c); g.arc(c, c, c * 0.13, 0, Math.PI * 2, true); g.fill();
  g.strokeStyle = 'rgb(255 255 255 / .5)'; g.lineWidth = w * 0.006; g.beginPath(); g.arc(c, c, c * 0.34, 0, 7); g.stroke();
};

/** The edge of a stack of pages: one line per leaf, so it is as many sheets as the book has. Air browns the ends, thumbs grey the middle. */
export const leaves = (roll: () => number, count: number, wear: number): Draw => (g, w, h) => {
  g.fillStyle = '#ece5d6'; g.fillRect(0, 0, w, h); const step = w / count;
  for (let i = 0; i < count; i++) { g.fillStyle = `rgb(255 253 246 / ${0.2 + roll() * 0.4})`; g.fillRect(i * step, 0, step * 0.6, h); g.fillStyle = `rgb(96 82 60 / ${0.12 + roll() ** 2 * 0.26})`; g.fillRect((i + 0.7) * step, 0, step * 0.3, h); }
  const tan = g.createLinearGradient(0, 0, 0, h); [[0, 0.34], [0.05, 0.16], [0.3, 0.07], [0.7, 0.07], [0.95, 0.16], [1, 0.34]].forEach(([k, a]) => tan.addColorStop(k, `rgb(150 108 56 / ${a * wear})`)); g.fillStyle = tan; g.fillRect(0, 0, w, h);
  const thumb = g.createLinearGradient(0, h * 0.25, 0, h * 0.75); thumb.addColorStop(0, 'rgb(88 78 66 / 0)'); thumb.addColorStop(0.5, `rgb(88 78 66 / ${0.16 * wear})`); thumb.addColorStop(1, 'rgb(88 78 66 / 0)'); g.fillStyle = thumb; g.fillRect(0, 0, w, h);
};
