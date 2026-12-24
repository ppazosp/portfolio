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
export const paperPage = (r: Read, roll: () => number, wear: number): Draw => (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  const m = w * 0.13; g.fillStyle = '#111';
  let y = set(g, r.title, m, h * 0.1, w - m * 2, h * 0.24, w * 0.085, `400 $ ${SERIF}`, 1.12) + h * 0.02;
  g.fillStyle = '#555'; y = set(g, r.by, m, y, w - m * 2, h * 0.08, w * 0.036, `400 $ ${SANS}`, 1.4); y = set(g, String(r.year), m, y, w, h * 0.04, w * 0.036, `400 $ ${SANS}`, 1.4) + h * 0.03;
  // greeked body: two columns of grey lines
  g.fillStyle = '#d9d9dc'; const cw = (w - m * 2 - w * 0.05) / 2;
  for (const c of [0, 1]) for (let i = 0, yy = y; yy < h * 0.9; i++, yy += h * 0.0125) g.fillRect(m + c * (cw + w * 0.05), yy, cw * ((i + c * 3) % 9 === 8 ? 0.55 : 1), h * 0.0055);
  // read with a marker and a pen in hand, and a coffee
  g.globalCompositeOperation = 'multiply'; g.lineCap = 'round';
  for (let i = 0, n = Math.round(wear * 5); i < n; i++) { const c = roll() < 0.5 ? 0 : 1, yy = y + (h * 0.9 - y) * roll() * 0.9, x = m + c * (cw + w * 0.05); g.strokeStyle = 'rgb(240 255 60 / .85)'; g.lineWidth = h * 0.011; for (let k = 0; k <= roll() * 2.6; k++) { g.beginPath(); g.moveTo(x + cw * roll() * 0.12, yy + k * h * 0.0125); g.lineTo(x + cw * (0.75 + roll() * 0.25), yy + k * h * 0.0125 + (roll() - 0.5) * 4); g.stroke(); } }
  g.strokeStyle = '#2f49c9'; g.lineWidth = w * 0.0035; for (let i = 0; i < wear * 3; i++) { const yy = y + (h * 0.8 - y) * roll(), x = w * (roll() < 0.5 ? 0.095 : 0.905), d = h * (0.03 + roll() * 0.05); g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x - 7, yy + d * 0.3, x + 6, yy + d * 0.7, x - 1, yy + d); g.stroke(); }
  const cx = w * 0.74, cy = h * 0.83, r0 = w * 0.17, off = roll() * 6; for (let i = 0; i < 260; i++) { const a = off + i / 260 * 5.7; g.strokeStyle = `rgb(125 78 32 / ${wear * (0.1 + 0.16 * Math.sin(a * 2.3 + off) ** 2)})`; g.lineWidth = w * (0.006 + 0.006 * Math.sin(a * 1.7) ** 2); g.beginPath(); g.arc(cx, cy, r0 + Math.sin(a * 3) * 1.5, a, a + 0.05); g.stroke(); }
  g.globalCompositeOperation = 'source-over';
};

/** A line I like, set to stand on the shelf: white on nothing, so the shelf can colour it. Returns its size in units. */
export function saying(text: string, from: string) {
  const px = 260, size = 0.335 * px, small = 0.13 * px, g = document.createElement('canvas').getContext('2d')!, face = `400 ${size}px ${SERIF}`, set = `\u201c${text}\u201d`;
  g.font = face; let max = 4 * px; const n = wrap(g, set, max).length;
  while (max > px && wrap(g, set, max - 6).length === n) max -= 6; // as narrow as it goes without another line, so the lines come out even
  const lines = wrap(g, set, max), wide = Math.max(...lines.map((l) => g.measureText(l).width)) + 8, lead = size * 1.06, drop = size * 0.26, h = small * 2.1 + lines.length * lead + drop;
  const map = paint(wide / px, h / px, (c, _, tall) => {
    c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; c.globalAlpha = 0.62; c.font = `400 ${small}px ${SANS}`; c.fillText(from, 4, small, wide - 8); c.globalAlpha = 1; c.font = face;
    lines.forEach((l, i) => c.fillText(l, 4, tall - drop - (lines.length - 1 - i) * lead));
  }, px);
  return { map, w: wide / px, h: h / px };
}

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

/** The rainbow on the back of a disc. */
export const disc: Draw = (g, w) => {
  const c = w / 2, sweep = g.createConicGradient(0.6, c, c);
  ['#eef0f3', '#a9f5ff', '#b7a4ff', '#ffb0e0', '#fff3b0', '#c9ffd9', '#eef0f3', '#c4c8ce', '#a9f5ff', '#ffb0e0', '#fff3b0', '#eef0f3', '#aeb3ba', '#eef0f3'].forEach((k, i, a) => sweep.addColorStop(i / (a.length - 1), k));
  g.fillStyle = sweep; g.beginPath(); g.arc(c, c, c, 0, 7); g.arc(c, c, c * 0.13, 0, 7, true); g.fill();
  g.strokeStyle = 'rgb(255 255 255 / .5)'; g.lineWidth = w * 0.012; g.beginPath(); g.arc(c, c, c * 0.34, 0, 7); g.stroke();
};

/** The edge of a stack of pages, browned at the outside and grubby where thumbs go. */
export const leaves = (roll: () => number, count: number): Draw => (g, w, h) => {
  g.fillStyle = '#e9e0cb'; g.fillRect(0, 0, w, h);
  // one light line per leaf, so the stack is as many sheets as the book has
  for (let i = 0, step = w / count; i < count; i++) { g.fillStyle = `rgb(255 251 238 / ${0.25 + roll() * 0.5})`; g.fillRect(i * step, 0, step * 0.55, h); g.fillStyle = `rgb(84 64 36 / ${0.18 + roll() ** 3 * 0.55})`; g.fillRect((i + 0.66) * step, 0, step * 0.34, h); }
  const tan = g.createLinearGradient(0, 0, 0, h); tan.addColorStop(0, 'rgb(120 82 36 / .4)'); tan.addColorStop(0.12, 'rgb(120 82 36 / .08)'); tan.addColorStop(0.88, 'rgb(120 82 36 / .08)'); tan.addColorStop(1, 'rgb(90 62 30 / .42)'); g.fillStyle = tan; g.fillRect(0, 0, w, h);
  g.save(); g.scale(w, w); const thumb = g.createRadialGradient(0.5, (h / w) * 0.45, 0, 0.5, (h / w) * 0.45, (h / w) * 0.25); thumb.addColorStop(0, 'rgb(70 58 44 / .32)'); thumb.addColorStop(1, 'rgb(70 58 44 / 0)'); g.fillStyle = thumb; g.fillRect(0, 0, 1, h / w); g.restore();
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgb(130 80 30 / ${0.1 + roll() * 0.25})`; g.beginPath(); g.arc(roll() * w, roll() * h, 0.6 + roll() * 2.2, 0, 7); g.fill(); }
};

/** A crack running in from the corner of a jewel case. */
export const crack = (roll: () => number): Draw => (g, w) => {
  g.lineJoin = 'round';
  const run = (x: number, y: number, a: number, long: number, width: number) => { for (let i = 0; i < long; i++) { const nx = x + Math.cos(a) * w * 0.04, ny = y + Math.sin(a) * w * 0.04; g.strokeStyle = `rgb(255 255 255 / ${0.85 * (1 - i / long)})`; g.lineWidth = width * (1 - (i / long) * 0.7); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); g.strokeStyle = `rgb(20 24 30 / ${0.35 * (1 - i / long)})`; g.lineWidth = width * 0.4; g.beginPath(); g.moveTo(x + 1.5, y + 1.5); g.lineTo(nx + 1.5, ny + 1.5); g.stroke(); x = nx; y = ny; a += (roll() - 0.5) * 0.7; if (long > 9 && roll() < 0.16) run(x, y, a + (roll() < 0.5 ? 1 : -1), long * 0.4, width * 0.7); } };
  run(w * 0.98, w * 0.1, 2.75, 17, 2.4); run(w * 0.98, w * 0.1, 2.1, 11, 1.8);
};

/** A four-pointed glint. */
export const star: Draw = (g, w) => {
  const c = w / 2, glow = g.createRadialGradient(c, c, 0, c, c, c * 0.5); glow.addColorStop(0, 'rgb(255 255 255 / .9)'); glow.addColorStop(1, 'rgb(255 255 255 / 0)');
  g.fillStyle = glow; g.fillRect(0, 0, w, w); g.fillStyle = '#fff'; g.beginPath();
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.lineTo(c + Math.cos(a) * c, c + Math.sin(a) * c); g.lineTo(c + Math.cos(a + Math.PI / 4) * c * 0.07, c + Math.sin(a + Math.PI / 4) * c * 0.07); }
  g.fill();
};
