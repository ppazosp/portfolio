// A closed laptop, standing on its hinge like a book with the lid outwards.
// Taken off the shelf it turns its back on you, and the base folds down.
import * as THREE from 'three';
import { paint } from './art';

const APPLE = 'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701';
const KEYS: [string, number][][] = [
  [['esc', 1.5], ...Array.from({ length: 12 }, (_, i): [string, number] => [`F${i + 1}`, 1]), ['', 1]],
  [...'`1234567890-='].map((k): [string, number] => [k, 1]).concat([['delete', 1.5]]),
  [['tab', 1.5], ...[...'QWERTYUIOP[]\\'].map((k): [string, number] => [k, 1])],
  [['caps lock', 1.8], ...[..."ASDFGHJKL;'"].map((k): [string, number] => [k, 1]), ['return', 1.7]],
  [['shift', 2.25], ...[...'ZXCVBNM,./'].map((k): [string, number] => [k, 1]), ['shift', 2.25]],
  [['fn', 1], ['control', 1], ['option', 1], ['command', 1.25], ['', 5], ['command', 1.25], ['option', 1], ['', 3]],
];

/** A slab with rounded corners and softened edges, from x0 to x1, standing on y = 0 and running back from z = 0. */
function slab(x0: number, x1: number, w: number, h: number, r: number, b: number) {
  const s = new THREE.Shape(); s.moveTo(r, b); s.lineTo(w - r, b); s.absarc(w - r, r, r - b, -Math.PI / 2, 0, false); s.lineTo(w - b, h - r); s.absarc(w - r, h - r, r - b, 0, Math.PI / 2, false); s.lineTo(r, h - b); s.absarc(r, h - r, r - b, Math.PI / 2, Math.PI, false); s.lineTo(b, r); s.absarc(r, r, r - b, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0 - b * 2, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, x0 + b);
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w, p.getY(i) / h); // so wear knows where the edges are
  return g.rotateY(Math.PI / 2);
}

/** `skin` ages the metal. Returns the parts, and what opens it (0 shut, 1 open). */
export function laptop({ w, h, t }: { w: number; h: number; t: number }, color: string, skin: (m: THREE.MeshPhysicalMaterial) => THREE.MeshPhysicalMaterial) {
  const LID = 0.042, seam = t / 2 - LID, OPEN = 1.9, metal = skin(new THREE.MeshPhysicalMaterial({ color, metalness: 0.9, roughness: 0.42, envMapIntensity: 1.35 }));
  const dark = new THREE.MeshStandardMaterial({ color: '#0b0c0e', roughness: 0.5 }), sticker = (map: THREE.Texture, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, ...o });

  const logo = sticker(paint(0.5, 0.5, (g, a) => { g.scale(a / 24, a / 24); g.fillStyle = '#fff'; g.fill(new Path2D(APPLE)); }, 700), { color: '#3a3d42', metalness: 1, roughness: 0.12 });
  const deck = sticker(paint(w, h, (g, a) => { // drawn as you would see it, hinge at the top
    const u = a / w, box = (x: number, y: number, bw: number, bh: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x * u, y * u, bw * u, bh * u, r * u); g.fill(); };
    const kw = 2.72, x0 = (w - kw) / 2, y0 = 0.2, gap = 0.024, rows = KEYS.length, kh = 0.165; box(x0 - 0.02, y0 - 0.02, kw + 0.04, rows * (kh + gap) + 0.02, 0.05, '#0c0d0f');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    KEYS.forEach((row, j) => { const total = row.reduce((s, [, k]) => s + k, 0), one = (kw - gap * (row.length - 1)) / total; let x = x0; for (const [name, k] of row) { const y = y0 + j * (kh + gap); box(x, y, one * k, kh, 0.022, '#1c1e21'); g.fillStyle = '#d9dbde'; g.font = `400 ${(name.length > 1 ? 0.034 : 0.062) * u}px 'Geist', sans-serif`; g.fillText(name, (x + one * k / 2) * u, (y + kh / 2) * u); x += one * k + gap; } });
    g.fillStyle = 'rgb(20 21 23 / 0.75)'; for (const side of [0.09, w - 0.09]) for (let i = -2; i <= 2; i++) for (let j = 0; j < 40; j++) { g.beginPath(); g.arc((side + i * 0.022) * u, (y0 + 0.02 + j * 0.0275) * u, 0.0055 * u, 0, 7); g.fill(); }
    g.strokeStyle = 'rgb(0 0 0 / 0.28)'; g.lineWidth = 0.006 * u; g.beginPath(); g.roundRect((w / 2 - 0.66) * u, 1.41 * u, 1.32 * u, 0.74 * u, 0.05 * u); g.stroke();
  }, 420));
  const picture = paint(w, h, (g, a, b) => {
    const u = a / w, m = 0.05; g.fillStyle = '#000'; g.fillRect(0, 0, a, b); g.save(); g.beginPath(); g.roundRect(m * u, m * u, (w - m * 2) * u, (h - m * 2 - 0.06) * u, [0.06 * u, 0.06 * u, 0, 0]); g.clip();
    g.fillStyle = '#101113'; g.fillRect(0, 0, a, b); g.font = `400 ${0.26 * u}px 'Geist Serif', serif`; g.textBaseline = 'top'; for (let i = 0; i < 6; i++) { g.fillStyle = `rgb(255 255 255 / ${[0.16, 0.26, 0.4, 0.6, 0.8, 1][i]})`; g.fillText('ship ship ship ship ship', 0.22 * u, (0.3 + i * 0.28) * u); }
    g.restore(); g.fillStyle = '#000'; g.beginPath(); g.roundRect((w / 2 - 0.17) * u, 0, 0.34 * u, 0.115 * u, [0, 0, 0.03 * u, 0.03 * u]); g.fill();
  }, 420);
  const screen = new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: 0.16, clearcoat: 0.5, clearcoatRoughness: 0.04, envMapIntensity: 0.25, emissive: '#ffffff', emissiveMap: picture, emissiveIntensity: 0 });
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o; };

  const lid = slab(seam + 0.002, t / 2, w, h, 0.1, 0.012), base = slab(-t / 2, seam - 0.004, w, h, 0.1, 0.02).translate(-seam, 0, 0);
  const glass = new THREE.ShapeGeometry(((s) => { const a = 0.018, r = 0.085; s.moveTo(a + r, a); s.lineTo(w - a, a); s.lineTo(w - a, h - a - r); s.absarc(w - a - r, h - a - r, r, 0, Math.PI / 2, false); s.lineTo(a + r, h - a); s.absarc(a + r, h - a - r, r, Math.PI / 2, Math.PI, false); s.lineTo(a, a); return s; })(new THREE.Shape()), 10);
  { const p = glass.attributes.position, uv = glass.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w, p.getY(i) / h); glass.translate(-w, 0, 0).rotateY(-Math.PI / 2).translate(seam, 0, 0); }
  const badge = new THREE.PlaneGeometry(0.46, 0.46).rotateY(Math.PI / 2).translate(t / 2 + 0.001, h / 2, -w / 2), keys = new THREE.PlaneGeometry(w, h).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(-0.003, h / 2, -w / 2);
  const ports = ([[0.42, 0.14, 0.05], [0.68, 0.085, 0.028], [1.02, 0.24, 0.022]] as const).map(([y, long, tall]) => new THREE.PlaneGeometry(tall, long).translate(-0.06, y, 0.001)); // HDMI, USB-C, SD card
  return {
    parts: () => { const lower = Object.assign(new THREE.Group(), { name: 'base' }); lower.position.x = seam; lower.add(mesh(base, metal), mesh(keys, deck, false), ...ports.map((p) => mesh(p, dark, false))); return [mesh(lid, metal), mesh(badge, logo, false), mesh(glass, screen, false), lower]; },
    open: (g: THREE.Group) => { const lower = g.getObjectByName('base')!; return (k: number) => { lower.rotation.z = OPEN * k; screen.emissiveIntensity = Math.max(0, k * 1.8 - 0.8); }; },
  };
}
