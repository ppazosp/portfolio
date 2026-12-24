// How things look once they have been read, carried and lent. Every mark is
// drawn where use puts it, stroke by stroke, and stays finer than you notice at
// first: ink rubbed off along edges and corners, card creased where it bends,
// hairlines and finger marks that only show when the light catches them.
import * as THREE from 'three';

type Point = [number, number];
export interface Marks {
  /** Width and height of the surface, in units of 100 mm. Points are measured from its bottom left. */
  size: Point;
  /** How much each edge is rubbed: top, right, bottom, left. */ edges?: [number, number, number, number];
  /** Lines the card has bent along; `ink` is how much print has flaked off them. */ creases?: { from: Point; to: Point; ink: number }[];
  hairs?: number; smudges?: number;
}
export interface Worn { /** r: print rubbed away, g: finger marks, b: hairlines. */ mask: THREE.Texture; relief: THREE.Texture | null }

const PX = 440;
/** Smooth random hills between 0 and 1, so wear comes in patches. */
const hills = (roll: () => number, n: number) => { const k = Array.from({ length: n + 2 }, roll); return (t: number) => { const x = t * n, i = Math.min(n, x | 0), f = x - i, e = f * f * (3 - 2 * f); return k[i] + (k[i + 1] - k[i]) * e; }; };

export function marks({ size: [w, h], edges = [1, 1, 1, 1], creases = [], hairs = 1, smudges = 1 }: Marks, amount: number, roll: () => number): Worn {
  const W = Math.max(8, Math.round(w * PX)), H = Math.max(8, Math.round(h * PX)), canvas = (fill: string) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; g.fillStyle = fill; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round'; return g; };
  const g = canvas('#000'); g.globalCompositeOperation = 'lighter';
  const line = (x0: number, y0: number, x1: number, y1: number, width: number, style: string) => { g.strokeStyle = style; g.lineWidth = width; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };

  // finger marks: soft ovals, most of them where a hand would hold it
  for (let i = 0; i < 16 * smudges * amount; i++) { const x = (roll() < 0.6 ? 1 - roll() * 0.3 : roll()) * W, y = roll() * H, r = (0.07 + roll() * 0.13) * PX; g.save(); g.translate(x, y); g.rotate(roll() * 3); g.scale(1, 0.5 + roll() * 0.4); const f = g.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, `rgb(0 ${60 + roll() * 70} 0)`); f.addColorStop(0.6, 'rgb(0 40 0)'); f.addColorStop(1, 'rgb(0 0 0)'); g.fillStyle = f; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); }
  // hairlines from sliding in and out: long, nearly straight, mostly lengthways
  for (let i = 0; i < 46 * hairs * amount * Math.min(1, w); i++) { const x = roll() * W, y = roll() * H, a = (roll() - 0.5) * (roll() < 0.8 ? 0.5 : 3), long = (0.08 + roll() ** 2 * 0.9) * PX, bend = (roll() - 0.5) * 0.06 * PX; g.strokeStyle = `rgb(0 0 255 / ${0.08 + roll() ** 3 * 0.5})`; g.lineWidth = 0.6 + roll() * 0.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * long / 2, y + Math.sin(a) * long / 2 + bend, x + Math.cos(a) * long, y + Math.sin(a) * long); g.stroke(); }

  // rubbed edges: many faint strokes along the edge, crowding at its ends
  const sides: [number, (t: number, d: number) => Point][] = [[w, (t, d) => [t * W, d]], [h, (t, d) => [W - d, t * H]], [w, (t, d) => [t * W, H - d]], [h, (t, d) => [d, t * H]]];
  sides.forEach(([long, at], k) => {
    const much = edges[k] * amount; if (!much) return; const patch = hills(roll, Math.max(4, Math.round(long * 9))), fine = hills(roll, Math.round(long * 70) + 4), slim = Math.min(1, Math.min(w, h) / 0.3);
    for (let i = 0, n = long * 1500; i < n; i++) {
      const t = roll(), end = Math.exp(-Math.min(t, 1 - t) * long / 0.05), here = Math.max(0, patch(t) * 1.1 + fine(t) * 0.4 - 0.72) + end * 0.9; if (roll() > here) continue;
      const d = -Math.log(1 - roll() * 0.98) * (0.0022 + 0.007 * end * slim) * PX * (0.6 + much), run = (0.004 + roll() * 0.02) / long, [x0, y0] = at(t, d), [x1, y1] = at(Math.min(1, t + run), d * (0.8 + roll() * 0.4));
      line(x0, y0, x1, y1, 0.5 + roll() * 0.7, `rgb(255 0 0 / ${Math.min(1, much) * (0.12 + roll() * 0.4)})`);
    }
  });

  // creases: a thin fold in the card, with the print flaking off along parts of it
  let relief: THREE.Texture | null = null;
  if (creases.length && amount) {
    const b = canvas('#808080');
    for (const { from, to, ink } of creases) {
      const n = 60, dx = (to[0] - from[0]) * PX, dy = -(to[1] - from[1]) * PX, len = Math.hypot(dx, dy), drift = hills(roll, 5), tiny = hills(roll, 40), flake = hills(roll, 22), nx = -dy / len, ny = dx / len;
      const pts = Array.from({ length: n + 1 }, (_, i): Point => { const t = i / n, off = (drift(t) - 0.5) * 0.02 * PX + (tiny(t) - 0.5) * 1.6; return [from[0] * PX + dx * t + nx * off, H - from[1] * PX + dy * t + ny * off]; });
      const trace = (c: CanvasRenderingContext2D, o: number) => { c.beginPath(); pts.forEach(([x, y], i) => c.lineTo(x + nx * o, y + ny * o + i * 0)); c.stroke(); };
      for (let s = 7; s >= 1; s--) { b.strokeStyle = 'rgb(0 0 0 / 0.1)'; b.lineWidth = s; trace(b, 0); b.strokeStyle = 'rgb(255 255 255 / 0.05)'; b.lineWidth = s; trace(b, 5); }
      for (let i = 0; i < n; i++) { const f = Math.max(0, flake(i / n) - 0.45) * 1.8 * ink * amount; if (f > 0.02) { const [p, q] = [pts[i], pts[i + 1]]; line(p[0], p[1], q[0], q[1], 0.8 + f * 1.1, `rgb(255 0 0 / ${Math.min(0.85, f)})`); } }
    }
    relief = new THREE.CanvasTexture(b.canvas); relief.anisotropy = 8;
  }
  const mask = new THREE.CanvasTexture(g.canvas); mask.anisotropy = 8;
  return { mask, relief };
}
