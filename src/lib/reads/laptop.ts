// A MacBook Air, 13-inch, built from its published size: 304.1 × 215 × 11.3 mm.
// It stands shut on its hinge like a book, lid outwards. Taken off the shelf it
// turns round and the base folds down, and the screen starts up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './art';
import type { Marks } from './wear';

const APPLE = 'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701';
type Key = [label: string, width: number];
const each = (s: string): Key[] => [...s].map((k) => [k, 1]);
/** Six rows, each 14.5 keys wide. The arrows are added on their own. */
const ROWS: Key[][] = [
  [['esc', 1.5], ...Array.from({ length: 12 }, (_, i): Key => [`F${i + 1}`, 1]), ['touch', 1]],
  [...each('`1234567890-='), ['delete', 1.5]],
  [['tab', 1.5], ...each('QWERTYUIOP[]\\')],
  [['caps lock', 1.75], ...each("ASDFGHJKL;'"), ['return', 1.75]],
  [['shift', 2.25], ...each('ZXCVBNM,./'), ['shift', 2.25]],
  [['fn', 1], ['control', 1], ['option', 1], ['command', 1.25], ['', 5], ['command', 1.25], ['option', 1]],
];
const ABOVE: Record<string, string> = { '`': '~', 1: '!', 2: '@', 3: '#', 4: '$', 5: '%', 6: '^', 7: '&', 8: '*', 9: '(', 0: ')', '-': '_', '=': '+', '[': '{', ']': '}', '\\': '|', ';': ':', "'": '"', ',': '<', '.': '>', '/': '?' };
const SIGN: Record<string, string> = { control: '\u2303', option: '\u2325', command: '\u2318' };

/** A rounded rectangle, anticlockwise, drawn in by `inset`. u runs along the width, v up from the hinge. */
function outline(u0: number, v0: number, w: number, h: number, r: number, inset: number, n: number) {
  const out: [number, number][] = [], q = Math.max(0.0005, r - inset);
  ([[u0 + w - r, v0 + r, -0.5], [u0 + w - r, v0 + h - r, 0], [u0 + r, v0 + h - r, 0.5], [u0 + r, v0 + r, 1]] as const).forEach(([cu, cv, from]) => { for (let i = 0; i <= n; i++) { const a = (from + (i / n) * 0.5) * Math.PI; out.push([cu + Math.cos(a) * q, cv + Math.sin(a) * q]); } });
  return out;
}
const path = (points: [number, number][], P: typeof THREE.Path = THREE.Path) => new P(points.map(([u, v]) => new THREE.Vector2(u, v)));

interface Body { u?: number; v?: number; w: number; h: number; r: number; /** How round the two edges are. */ low: number; high: number; x0: number; x1: number; n?: number; holes?: THREE.Path[]; open?: boolean }
/** A milled block: rounded corners, rounded edges, flat faces at x0 and x1. */
function milled({ u = 0, v = 0, w, h, r, low, high, x0, x1, n = 12, holes = [], open = false }: Body) {
  const rings: [number, number][] = [], arc = 6;
  for (let i = 0; i <= arc; i++) { const a = (i / arc) * Math.PI / 2; rings.push([low * (1 - Math.sin(a)), x0 + low * (1 - Math.cos(a))]); }
  for (let i = 0; i <= arc; i++) { const a = (i / arc) * Math.PI / 2; rings.push([high * (1 - Math.cos(a)), x1 - high * (1 - Math.sin(a))]); }
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], m = (n + 1) * 4;
  rings.forEach(([inset, x], j) => { for (const [a, b] of outline(u, v, w, h, r, inset, n)) { pos.push(x, b, -a); uv.push((a - u) / w, (b - v) / h); } if (j) for (let i = 0; i < m; i++) { const a = (j - 1) * m + i, b = (j - 1) * m + ((i + 1) % m); idx.push(a, b, b + m, a, b + m, a + m); } });
  const side = new THREE.BufferGeometry(); side.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); side.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); side.setIndex(idx); side.computeVertexNormals();
  const face = (x: number, inset: number, up: boolean) => {
    const s = path(outline(u, v, w, h, r, inset, n), THREE.Shape) as THREE.Shape; if (up) s.holes = holes; const g = new THREE.ShapeGeometry(s); const p = g.attributes.position, t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) t.setXY(i, (p.getX(i) - u) / w, (p.getY(i) - v) / h);
    if (!up) { const k = g.index!; for (let i = 0; i < k.count; i += 3) { const a = k.getX(i); k.setX(i, k.getX(i + 1)); k.setX(i + 1, a); } g.computeVertexNormals(); }
    return g.rotateY(Math.PI / 2).translate(x, 0, 0);
  };
  return mergeGeometries([side, face(x1, high, true), ...(open ? [] : [face(x0, low, false)])]);
}

type Use = <M extends THREE.MeshStandardMaterial>(m: M, use: Partial<Marks>) => M;
export function laptop({ w, h, t }: { w: number; h: number; t: number }, color: string, use: Use, wear: number) {
  const LID = 0.036, SLIT = 0.004, seam = t / 2 - LID - SLIT, OPEN = 1.9, R = 0.115;
  const metal = new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: 0.36 }); // bead-blasted and anodised: smooth, with no grain you could see
  // carried in a bag every day: a few hairlines you only see in the light; never a bump
  const shell = use(metal.clone(), { edges: [0, 0, 0, 0], hairs: 0.6, smudges: 0 }), deck = use(metal.clone(), { edges: [0, 0, 0, 0], hairs: 0.3, smudges: 0 });
  const black = new THREE.MeshPhysicalMaterial({ color: '#08080a', roughness: 0.55 }), keycap = new THREE.MeshPhysicalMaterial({ color: '#0d0d0f', roughness: 0.48, sheen: 0.15, sheenRoughness: 0.6 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#020203', roughness: 0.06, envMapIntensity: 0.55 }), polished = new THREE.MeshPhysicalMaterial({ color: '#8f9296', metalness: 1, roughness: 0.07, transparent: true, alphaTest: 0.02 });
  const apple = (fill: string, px = 1400) => paint(0.5, 0.5, (g, a) => { g.translate(a * 0.04, a * 0.04); g.scale(a * 0.92 / 24, a * 0.92 / 24); g.fillStyle = fill; g.fill(new Path2D(APPLE)); }, px);
  polished.alphaMap = paint(0.5, 0.5, (g, a) => { g.fillStyle = '#000'; g.fillRect(0, 0, a, a); g.translate(a * 0.04, a * 0.04); g.scale(a * 0.92 / 24, a * 0.92 / 24); g.fillStyle = '#fff'; g.fill(new Path2D(APPLE)); }, 1400);
  const boot = new THREE.MeshBasicMaterial({ map: apple('#fff'), transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o; };

  // the lid, with its glass on the inside
  const lid = milled({ w, h, r: R, low: 0.004, high: 0.012, x0: seam + SLIT, x1: t / 2 });
  const pane = milled({ u: 0.014, v: 0.05, w: w - 0.028, h: h - 0.064, r: R - 0.014, low: 0.002, high: 0.001, x0: seam + SLIT - 0.0025, x1: seam + SLIT + 0.002 });
  const badge = new THREE.PlaneGeometry(0.44, 0.44).rotateY(Math.PI / 2).translate(t / 2 + 0.0006, h / 2, -w / 2);
  const start = new THREE.PlaneGeometry(0.4, 0.4).rotateY(-Math.PI / 2).translate(seam + SLIT - 0.0032, h * 0.515, -w / 2), lens = new THREE.CircleGeometry(0.012, 24).rotateY(-Math.PI / 2).translate(seam + SLIT - 0.003, h - 0.055, -w / 2);

  // The base, in place around the hinge. On the deck, `x` runs from your left and `y` from the hinge towards you.
  const PITCH = 0.19, GAP = 0.026, ROW = 0.1815, wide = 14.5 * PITCH - GAP, left = (w - wide) / 2, first = 0.165, deep = ROWS.length * ROW - GAP + 0.02, DEEP = 0.014;
  const hole = (x: number, y: number, bw: number, bh: number, r: number) => path(outline(w - x - bw, y, bw, bh, r, 0, 8).reverse()), pad = { x: (w - 1.25) / 2, y: 1.305, w: 1.25, h: 0.79 };
  const base = milled({ w, h, r: R, low: 0.03, high: 0.005, x0: -t / 2, x1: seam, holes: [hole(left - 0.012, first - 0.012, wide + 0.024, deep + 0.004, 0.03), hole(pad.x, pad.y, pad.w, pad.h, 0.035)] });
  const wall = (x: number, y: number, bw: number, bh: number, r: number) => { const ring = outline(w - x - bw, y, bw, bh, r, 0, 8), pos: number[] = [], idx: number[] = [], m = ring.length; for (const at of [seam, seam - DEEP - 0.004]) for (const [u, v] of ring) pos.push(at, v, -u); ring.forEach((_, i) => { const k = (i + 1) % m; idx.push(i, k, i + m, k, k + m, i + m); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const floor = new THREE.PlaneGeometry(wide + 0.06, deep + 0.04).rotateY(Math.PI / 2).translate(seam - DEEP, first + deep / 2, -w / 2);
  const trackpad = milled({ u: w - pad.x - pad.w + 0.005, v: pad.y + 0.005, w: pad.w - 0.01, h: pad.h - 0.01, r: 0.031, low: 0.001, high: 0.0025, x0: seam - 0.006, x1: seam - 0.0012, n: 8 }), under = new THREE.PlaneGeometry(pad.w + 0.02, pad.h + 0.02).rotateY(Math.PI / 2).translate(seam - 0.007, pad.y + pad.h / 2, -w / 2);
  const caps: THREE.BufferGeometry[] = [], cap = (x: number, y: number, kw: number, kh: number) => { caps.push(milled({ u: w - x - kw, v: y, w: kw, h: kh, r: 0.02, low: 0.001, high: 0.004, x0: seam - DEEP, x1: seam - 0.0012, n: 4, open: true })); return { x, y, w: kw, h: kh }; };
  const laid: { label: string; x: number; y: number; w: number; h: number }[] = [];
  ROWS.forEach((row, j) => { let x = left; for (const [label, k] of row) { laid.push({ label, ...cap(x, first + j * ROW, k * PITCH - GAP, ROW - GAP) }); x += k * PITCH; } });
  { const y = first + 5 * ROW, x = left + 11.5 * PITCH, kw = PITCH - GAP, half = (ROW - GAP - 0.008) / 2, low = y + half + 0.008; for (const [label, kx, ky] of [['\u25c2', 0, low], ['\u25b4', 1, y], ['\u25be', 1, low], ['\u25b8', 2, low]] as const) laid.push({ label, ...cap(x + kx * PITCH, ky, kw, half) }); }
  const keys = mergeGeometries(caps), print = paint(wide, deep, (g, a) => {
    const u = a / wide, font = "'Geist', system-ui, sans-serif"; g.fillStyle = '#e8e9eb';
    for (const { label, x, y, w: kw, h: kh } of laid) {
      const cx = (x - left + kw / 2) * u, cy = (y - first + kh / 2) * u, l = (x - left + 0.02) * u, r = (x - left + kw - 0.02) * u, foot = (y - first + kh - 0.024) * u, end = x > w / 2;
      g.textBaseline = 'middle'; g.textAlign = 'center';
      if (label === 'touch') { g.strokeStyle = 'rgb(255 255 255 / 0.2)'; g.lineWidth = 0.003 * u; g.beginPath(); g.arc(cx, cy, 0.05 * u, 0, 7); g.stroke(); continue; }
      if (/^F\d/.test(label)) { g.font = `400 ${0.032 * u}px ${font}`; g.fillText(label, cx, foot - 0.004 * u); continue; }
      if (label.length > 1) { g.textBaseline = 'alphabetic'; g.font = `400 ${0.034 * u}px ${font}`; g.textAlign = end ? 'right' : 'left'; g.fillText(label, end ? r : l, foot + 0.006 * u); if (SIGN[label]) { g.font = `400 ${0.044 * u}px ${font}`; g.textAlign = end ? 'left' : 'right'; g.fillText(SIGN[label], end ? l : r, (y - first + 0.052) * u); } continue; }
      if (ABOVE[label]) { g.font = `400 ${0.046 * u}px ${font}`; g.fillText(ABOVE[label], cx, cy - 0.032 * u); g.fillText(label, cx, cy + 0.034 * u); continue; }
      g.font = `400 ${(/[A-Z]/.test(label) ? 0.064 : 0.036) * u}px ${font}`; g.fillText(label, cx, cy);
    }
  }, 620);
  const legends = new THREE.PlaneGeometry(wide, deep).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(seam - 0.0007, first + deep / 2, -w / 2), ink = new THREE.MeshBasicMaterial({ map: print, transparent: true, depthWrite: false, opacity: 0.86 });
  // the keys you hit most go shiny
  const polish = legends.clone().translate(-0.0002, 0, 0), shine = new THREE.MeshPhysicalMaterial({ color: '#0b0b0d', roughness: 0.2, transparent: true, depthWrite: false, opacity: wear, alphaMap: paint(wide, deep, (g, a, b) => {
    const u = a / wide; g.fillStyle = '#000'; g.fillRect(0, 0, a, b);
    for (const { label, x, y, w: kw, h: kh } of laid) { const k = label === '' ? 0.9 : 'EASTNIORLC'.includes(label) ? 0.85 : ['command', 'return', 'delete', 'shift'].includes(label) ? 0.6 : /^[A-Z]$/.test(label) ? 0.35 : 0; if (!k) continue; g.save(); g.translate((x - left + kw / 2) * u, (y - first + kh / 2) * u); g.scale(kw / kh, 1); const r = kh * 0.46 * u, f = g.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, `rgb(255 255 255 / ${k})`); f.addColorStop(0.55, `rgb(255 255 255 / ${k * 0.7})`); f.addColorStop(1, 'rgb(255 255 255 / 0)'); g.fillStyle = f; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); }
  }, 300) });
  const spindle = new THREE.CylinderGeometry(0.02, 0.02, w - 0.62, 20).rotateX(Math.PI / 2).translate(seam, 0.012, -w / 2);
  const feet = [[0.3, 0.2], [w - 0.3, 0.2], [0.3, h - 0.2], [w - 0.3, h - 0.2]].map(([u, v]) => new THREE.CylinderGeometry(0.06, 0.055, 0.008, 28).rotateZ(Math.PI / 2).translate(-t / 2 - 0.003, v, -u));
  // headphones on the right; power and two USB-C on the left
  const middle = (seam - t / 2) / 2, slot = (y: number, long: number, thin: number) => { const s = path(outline(-thin / 2, -long / 2, thin, long, thin / 2 - 0.0005, 0, 8), THREE.Shape) as THREE.Shape; return new THREE.ShapeGeometry(s).rotateY(Math.PI).translate(middle, y, -w - 0.0006); };
  const ports = mergeGeometries([new THREE.CircleGeometry(0.0175, 28).translate(middle, 0.3, 0.0006), slot(0.27, 0.2, 0.034), slot(0.52, 0.09, 0.03), slot(0.72, 0.09, 0.03)]), collar = new THREE.RingGeometry(0.0175, 0.0215, 28).translate(middle, 0.3, 0.0007);

  return {
    parts: () => {
      const lower = Object.assign(new THREE.Group(), { name: 'base' }), inner = new THREE.Group(); lower.position.x = seam; inner.position.x = -seam; lower.add(inner);
      inner.add(mesh(base, deck), mesh(wall(left - 0.012, first - 0.012, wide + 0.024, deep + 0.004, 0.03), metal, false), mesh(floor, black, false), mesh(keys, keycap, false), ...(wear ? [mesh(polish, shine, false)] : []), mesh(legends, ink, false), mesh(under, black, false), mesh(trackpad, metal, false), mesh(ports, black, false), mesh(collar, polished, false), ...feet.map((f) => mesh(f, black, false)));
      const glow = mesh(start, boot, false); glow.renderOrder = 4;
      return [mesh(lid, shell), mesh(pane, glass, false), mesh(badge, polished, false), mesh(lens, black, false), glow, mesh(spindle, black, false), lower];
    },
    open: (g: THREE.Group) => { const lower = g.getObjectByName('base')!; return (k: number) => { lower.rotation.z = OPEN * k; boot.opacity = Math.max(0, k * 4 - 3); }; },
  };
}
