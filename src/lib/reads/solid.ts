// The parts of a book: covers with rolled edges, a hinge and softened corners, a
// rounded spine, and a block of leaves that no longer sit quite flush.
import * as THREE from 'three';

type P3 = [number, number, number];
interface Part { us: number[]; vs: number[]; at: (u: number, v: number) => P3; uv?: (u: number, v: number) => [number, number]; mat: number; flip?: boolean }

/** One geometry from bendable grids. Seen from outside, u runs right and v up (or left, with `flip`). */
export function solid(parts: Part[]) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], g = new THREE.BufferGeometry();
  for (const { us, vs, at, mat, flip, uv: map = (u: number, v: number): [number, number] => [u / us.at(-1)!, v / vs.at(-1)!] } of parts) {
    const base = pos.length / 3, from = idx.length, n = us.length;
    for (const v of vs) for (const u of us) { pos.push(...at(u, v)); uv.push(...map(u, v)); }
    for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = base + j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(...(flip ? [a, d, b, a, c, d] : [a, b, d, a, d, c])); }
    g.addGroup(from, idx.length - from, mat);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** Steps that crowd at the ends, where edges roll over. */
const crowd = (len: number, b: number, n: number) => [0, b * 0.15, b * 0.5, b, ...steps(b * 3, len - b * 3, n), len - b, len - b * 0.5, len - b * 0.15, len];

/**
 * A cover: hinge at z0, running back to z0 - w. Its outside faces +x (dir 1)
 * or -x (dir -1). `corner` is the radius of the fore-edge corners, and `bend`
 * pushes the surface outwards; there is detail to bend near the hinge. Materials: 0 outside, 1 edges, 2 inside.
 */
export function cover(o: { x: number; dir: 1 | -1; z0: number; w: number; h: number; thick: number; corner: [number, number]; bend?: (u: number, v: number) => number }) {
  const { x, dir, z0, w, h, thick, corner, bend = () => 0 } = o, b = Math.min(0.012, thick * 0.5), us = [...crowd(w, b, 14), ...steps(0.02, 0.12, 28)].sort((p, q) => p - q), vs = crowd(h, b, 18);
  // square corner to round corner, without tearing the grid
  const round = (u: number, v: number): [number, number] => { for (const [r, low] of [[corner[0], true], [corner[1], false]] as const) { const p = r - (w - u), q = r - (low ? v : h - v); if (p > 0 && q > 0) { const k = Math.max(p, q) / Math.hypot(p, q); u = w - r + p * k; v = low ? r - q * k : h - r + q * k; return [u, v]; } } return [u, v]; };
  // a board's edge rolls over; card is too thin for that to show
  const roll = (u: number, v: number) => { const d = Math.min(v, h - v, w - u); return thick > 0.01 && d < b ? b - Math.sqrt(b * b - (b - d) ** 2) : 0; };
  const put = (u: number, v: number, depth: number): P3 => { const [a, c] = round(u, v); return [x + dir * (bend(a, c) - depth), c, z0 - a]; };
  const rim: [number, number][] = [...us.map((u) => [u, 0] as [number, number]), ...vs.slice(1).map((v) => [w, v] as [number, number]), ...us.slice(0, -1).reverse().map((u) => [u, h] as [number, number])];
  return solid([
    { us, vs, mat: 0, flip: dir < 0, at: (u, v) => put(u, v, roll(u, v)), uv: (u, v) => { const [a, c] = round(u, v); return [a / w, c / h]; } },
    { us, vs, mat: 2, flip: dir > 0, at: (u, v) => put(u, v, thick) },
    { us: rim.map((_, i) => i), vs: [0, 1], mat: 1, flip: dir > 0, at: (i, k) => put(...rim[i], k ? thick : roll(...rim[i])) },
  ]);
}

/** The leaves between the covers; no two of them end in quite the same place. */
export function block(o: { t: number; h: number; z0: number; z1: number; y0: number; hollow: number; roll: () => number; loose: number }) {
  const { t, h, z0, z1, y0, hollow, roll, loose } = o, N = 30, off = steps(0, 1, N).map(() => (roll() - 0.5) * loose), off2 = off.map(() => (roll() - 0.5) * loose * 0.5), us = steps(0, 1, N);
  const at = (k: number) => Math.round(k * N), wave = (v: number) => Math.sin(v * 9 + off[3] * 900) * loose * 0.35, fore = (k: number) => z1 + hollow * Math.sin(k * Math.PI) + off[at(k)];
  return solid([
    { us, vs: steps(0, 1, 10), mat: 0, flip: true, at: (k, v) => [(k - 0.5) * t + wave(v), y0 + v * h, fore(k)] },
    { us, vs: steps(0, 1, 6), mat: 0, flip: true, at: (k, v) => [(k - 0.5) * t + wave(1), y0 + h + off2[at(k)] * v, fore(k) + (z0 - fore(k)) * (1 - v)] },
    { us, vs: [0, 1], mat: 0, at: (k, v) => [(k - 0.5) * t + wave(0), y0, fore(k) + (z0 - fore(k)) * (1 - v)] },
  ]);
}

/** Hardback spine: a shallow arc, a little softer at head and tail. */
export function roundSpine(t: number, h: number, thick: number, crush: number, roll: () => number) {
  const bulge = t * 0.2, us = steps(0, 1, 16), vs = crowd(h, 0.02, 14), a = roll() * 6, b = roll() * 6;
  const at = (k: number, v: number, inset: number): P3 => {
    const head = Math.exp(-(h - v) / 0.035), tail = Math.exp(-v / 0.03), z = bulge * (Math.cos((k - 0.5) * Math.PI) - 1);
    return [(k - 0.5) * (t - inset * 2), v - crush * 0.02 * head * (0.6 + 0.4 * Math.sin(k * 7 + a)) + crush * 0.012 * tail * (0.6 + 0.4 * Math.sin(k * 8 + b)), z - inset - crush * 0.03 * (head + tail * 0.7) * Math.sin(k * Math.PI)];
  };
  return { bulge, g: solid([{ us, vs, mat: 0, at: (k, v) => at(k, v, 0) }, { us, vs: [0, 1], mat: 1, at: (k, s) => at(k, h, s * thick) }]) };
}
