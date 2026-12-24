// The object each kind of read becomes, at true size: 1 unit is 100 mm.
// Origin: bottom front edge of the spine. The spine faces +z, the front faces
// +x and the body runs back to -z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { crack, disc, image, insert, leaves, paint, paperPage, picture, sleeve, spineText } from './art';
import { laptop } from './laptop';
import { block, cover, roundSpine, solid, steps } from './solid';
import { dice, worn, type Wear } from './wear';
import type { Read } from './types';

/** w: front width, h: height, t: spine thickness, reach: how far what is inside slides out, drop: how far it hangs below itself once open. */
export interface Size { w: number; h: number; t: number; reach?: number; drop?: number }
export interface Model {
  read: Read; size: Size;
  /** How strongly the laminate throws a rainbow (0 to 1), and where the band sits. */
  holo: { value: number }; shift: { value: number };
  /** A copy to stand on the shelf. `slide` pulls out what is inside, or opens it (0 to 1). */
  copy(): { group: THREE.Group; slide?: (k: number) => void };
}

const SIZES: Record<Exclude<Read['kind'], 'book'>, Size> = {
  paper: { w: 2.1, h: 2.97, t: 0.1 },   // A4 in a report cover
  page: { w: 1.35, h: 1.9, t: 0.15 },   // software case
  film: { w: 1.35, h: 1.9, t: 0.14, reach: 0.5 }, // DVD case
  video: { w: 1.03, h: 1.87, t: 0.25, reach: 0.42 }, // VHS sleeve
  audio: { w: 1.42, h: 1.25, t: 0.1, reach: 0.62 },  // jewel case
  laptop: { w: 3.126, h: 2.212, t: 0.155, drop: 0.95 }, // MacBook Pro, 14-inch
};
/** Thickness of a book from its pages: about 0.11 mm a leaf, plus 6 mm of boards on a hardback. */
const thick = (r: Read) => ((r.pages ?? 160) / 2) * 0.11 + (r.binding === 'hardcover' ? 6 : 0.6);
export const sizeOf = (r: Read): Size => (r.kind === 'book' ? (([w, h, t]) => ({ w: w / 100, h: h / 100, t: t / 100 }))(r.size ?? [140, 210, thick(r)]) : SIZES[r.kind]);

const mesh = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = shadow; return o; };
/** A box spanning x0..x1, y0..y1, z0..z1. Groups: 0 = +x face, 1 = +z face, 2 = the rest. */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  g.clearGroups(); g.addGroup(0, 6, 0); g.addGroup(24, 6, 1); g.addGroup(6, 18, 2); g.addGroup(30, 6, 2);
  return g;
}

type Skin = THREE.MeshPhysicalMaterialParameters;
/** Printed and laminated, with a holographic band that slides across it as it turns. */
const laminate = (map: THREE.Texture | null, o: Skin = {}) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.52, clearcoat: 1, clearcoatRoughness: 0.07, iridescence: 0.35, iridescenceIOR: 1.35, iridescenceThicknessRange: [120, 480], envMapIntensity: 0.7, ...o });
const plastic = (color: string, opacity: number) => new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 1, iridescenceIOR: 1.4, iridescenceThicknessRange: [200, 600], side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.8 });
const silver = () => new THREE.MeshPhysicalMaterial({ map: paint(1.2, 1.2, disc), transparent: true, side: THREE.DoubleSide, roughness: 0.16, metalness: 0.55, iridescence: 1, clearcoat: 1 });
const matte = (color: string, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: 0.6 });

export async function build(read: Read): Promise<Model> {
  const size = sizeOf(read), { w, h, t } = size, holo = { value: 0 }, shift = { value: 0 };
  const [front, spine, icon] = await Promise.all([image(read.front), image(read.spine), image(read.icon)]);
  const roll = dice(read.id), amount = read.wear, seeds = dice(`${read.id} surfaces`);
  const aged = <M extends THREE.MeshStandardMaterial>(m: M, on: [number, number], o: Partial<Wear> = {}) => worn(m, { size: on, seed: seeds(), amount, chip: 1, ...o });
  const print = (tex: THREE.Texture | null, on: [number, number], o: Partial<Wear> = {}, skin?: Skin) => aged(laminate(tex, skin), on, { holo, shift, ...o });
  const spineMap = (bg = read.color, ink = read.ink, sw = t, sh = h) => (spine ? picture(spine) : paint(sw, sh, spineText(read, bg, ink, icon), 700));
  const sheets = Math.round((read.pages ?? 160) / 2), paper = new THREE.MeshStandardMaterial({ map: paint(1, h / (t * 0.8), leaves(roll, sheets), Math.min(1024, sheets * 4)), roughness: 1, envMapIntensity: 0.5 });
  const make = (parts: () => THREE.Object3D[], slide?: (g: THREE.Group) => (k: number) => void): Model => ({ read, size, holo, shift, copy() { const group = new THREE.Group(); group.add(...parts()); return { group, slide: slide?.(group) }; } });

  if (read.kind === 'book') {
    const soft = read.binding === 'paperback', turned = (r: number) => 0.02 + r * (0.02 + roll() * 0.035) * amount;
    // a paperback creases along the hinge and cracks down the spine; a hardback rubs at its edges
    const face = print(front ? picture(front) : paint(w, h, insert(read, null, icon)), [w, h], { fade: 0.12, crease: soft ? [0.075 + roll() * 0.02] : [], chip: soft ? 1 : 1.1 });
    const side = print(spineMap(), [t, h], { fade: 0.3, chip: 0.85, crease: soft ? (t < 0.12 ? [0.45] : [0.3, 0.52, 0.74]).map((k) => t * (k + (roll() - 0.5) * 0.1)) : [] });
    const plain = print(null, [w, h], {}, { color: read.color }), rim = print(null, [w, h], { chip: 1.3 }, { color: soft ? '#e6e0d2' : read.color }), lining = aged(matte(soft ? '#e9e4d8' : '#d9d2c4', 0.9), [w, h], { chip: 0 });
    const curl = (0.02 + roll() * 0.03) * amount * (soft ? 1.5 : 0.5), ear = soft ? 0.24 + roll() * 0.12 : 0, twist = roll() * 3;
    const bend = (side_: number) => (u: number, v: number) => {
      const k = u / w, lift = curl * side_ * k ** 2.4 * (1 + 0.35 * Math.sin((v / h) * 3 + twist));
      return soft ? lift + Math.max(0, ear - (w - u) - v) ** 2 * 2.2 * amount * side_ : lift - 0.011 * Math.exp(-(((u - 0.055) / 0.024) ** 2)); // dog-ear, or the groove a hardback hinges on
    };
    if (soft) {
      const c = 0.006, us = steps(0, 1, 8), vs = steps(0, h, 12);
      const back = solid([{ us, vs, mat: 0, at: (k, v) => [(k - 0.5) * t, v, -0.014 * amount * Math.sin(k * Math.PI) - (Math.exp(-(h - v) / 0.03) + Math.exp(-v / 0.03)) * 0.006 * amount * Math.sin(k * Math.PI)] }, { us, vs: [0, 1], mat: 1, at: (k, s) => [(k - 0.5) * t, h, -s * c - 0.02 * amount * Math.sin(k * Math.PI)] }]);
      const lid = cover({ x: t / 2, dir: 1, z0: 0, w, h, thick: c, corner: [turned(1), turned(1)], bend: bend(1) }), under = cover({ x: -t / 2, dir: -1, z0: 0, w, h, thick: c, corner: [turned(1), turned(1)], bend: bend(0.5) });
      const pages = block({ t: t - c * 2, h: h - 0.012, y0: 0.006, z0: -0.024, z1: -w + 0.012, hollow: 0, roll, loose: 0.012 * amount });
      return make(() => [mesh(back, [side, rim]), mesh(lid, [face, rim, lining]), mesh(under, [plain, rim, lining]), mesh(pages, paper)]);
    }
    const b = 0.028, { g, bulge } = roundSpine(t, h, b, amount, roll); // boards overhang the page block by 3 mm
    const lid = cover({ x: t / 2, dir: 1, z0: -bulge, w: w - bulge, h, thick: b, corner: [turned(0.7), turned(0.7)], bend: bend(1) }), under = cover({ x: -t / 2, dir: -1, z0: -bulge, w: w - bulge, h, thick: b, corner: [turned(0.7), turned(0.7)], bend: bend(0.6) });
    const pages = block({ t: t - b * 2, h: h - 0.06, y0: 0.03, z0: -bulge - 0.03, z1: -w + 0.035, hollow: bulge * 0.8, roll, loose: 0.01 * amount });
    return make(() => [mesh(g, [side, plain]), mesh(lid, [face, rim, lining]), mesh(under, [plain, rim, lining]), mesh(pages, paper)]);
  }

  if (read.kind === 'laptop') { const o = laptop(size, read.color, (m) => aged(m, [w, h], { chip: 0, scratch: 0.7, under: '#8d9096' })); return make(o.parts, o.open); }

  if (read.kind === 'paper') {
    const page = new THREE.MeshStandardMaterial({ map: front ? picture(front) : paint(w, h, paperPage(read, roll, amount)), color: '#ececea', roughness: 0.9, envMapIntensity: 0.5 });
    aged(page, [w, h], { chip: 0.35, scratch: 0 });
    const curl = (u: number, v: number) => 0.05 * amount * (u / w) ** 2.2 * (1 + 0.5 * Math.sin((v / h) * 4)), at = { z0: -0.02, h, bend: curl };
    const leaf = cover({ ...at, x: 0.014, dir: 1, w: w - 0.035, thick: 0.03, corner: [0.02, 0.03] }), clear = cover({ ...at, x: 0.028, dir: 1, w: w - 0.02, thick: 0.003, corner: [0.05, 0.05] }), backing = cover({ ...at, x: -0.024, dir: 1, w: w - 0.02, thick: 0.008, corner: [0.05, 0.05] });
    const bar = new RoundedBoxGeometry(t, h, 0.13, 4, 0.035).translate(0, h / 2, -0.065), label = new THREE.PlaneGeometry(t * 0.8, h * 0.985).translate(0, h / 2, 0.001);
    const film = aged(plastic('#ffffff', 0.1), [w, h], { chip: 0, scratch: 1 }), tint = aged(plastic(read.color, 0.88), [t, h], { chip: 0.3, scratch: 1 }), type = new THREE.MeshBasicMaterial({ map: paint(t * 0.8, h * 0.985, (g, a, b) => { spineText(read, 'rgb(0 0 0 / 0)', read.ink)(g, a, b); }, 700), transparent: true });
    return make(() => { const l = mesh(label, type, false); l.renderOrder = 3; return [mesh(leaf, [page, paper, paper]), mesh(clear, film, false), mesh(backing, tint), mesh(bar, tint), l]; });
  }

  if (read.kind === 'page') {
    const art = print(paint(w - 0.06, h - 0.06, insert(read, front, icon)), [w, h], { chip: 0, fade: 0.2 }), white = matte('#e9ebee');
    const inner = box(-t / 2 + 0.02, t / 2 - 0.02, 0.03, h - 0.03, -w + 0.1, -0.02), side = print(spineMap('#f4f5f7', '#111113', t - 0.04, h - 0.06), [t, h], { chip: 0, fade: 0.3 });
    const shell = new RoundedBoxGeometry(t, h, w, 5, 0.05).translate(0, h / 2, -w / 2), skin = aged(plastic(read.color, 0.58), [w, h], { chip: 0, scratch: 1.6 });
    return make(() => { const s = mesh(shell, skin); s.renderOrder = 2; return [mesh(inner, [art, side, white]), s]; });
  }

  if (read.kind === 'film') {
    const face = print(paint(w - 0.05, h - 0.05, insert(read, front, icon), 500), [w, h], { chip: 0, scratch: 1.2, fade: 0.08, holo: { value: 0 } }), side = print(spineMap(), [t, h], { chip: 0, scratch: 0.8 });
    const shell = new RoundedBoxGeometry(t, h, w, 4, 0.022).translate(0, h / 2, -w / 2), black = aged(matte('#121315', 0.38), [w, h], { chip: 0, scratch: 1.4 });
    const sheet = new THREE.PlaneGeometry(w - 0.05, h - 0.05, 1, 1).rotateY(Math.PI / 2).translate(t / 2 + 0.0015, h / 2, -w / 2), back = new THREE.PlaneGeometry(t - 0.03, h - 0.05).translate(0, h / 2, 0.0015);
    const cd = new THREE.CircleGeometry(0.6, 64).rotateY(Math.PI / 2).translate(0, h / 2, -0.7), foil = aged(silver(), [1.2, 1.2], { chip: 0, scratch: 1.5 });
    return make(() => [mesh(shell, black), mesh(sheet, face, false), mesh(back, side, false), Object.assign(new THREE.Group(), { name: 'in' }).add(mesh(cd, foil))],
      (g) => { const o = g.getObjectByName('in')!; return (k) => { o.position.z = -size.reach! * k; }; });
  }

  if (read.kind === 'video') {
    const face = print(paint(w, h, sleeve(read, front)), [w, h], { chip: 1.35, fade: 0.15 }), side = print(spineMap('#0d0d0f', '#ffffff'), [t, h], { chip: 1, fade: 0.2 }), card = print(null, [w, h], { chip: 1.2 }, { color: '#0d0d0f' });
    const c = 0.012, wall = [box(t / 2 - c, t / 2, 0, h, -w, 0), box(-t / 2, -t / 2 + c, 0, h, -w, 0), box(-t / 2 + c, t / 2 - c, 0, h, -c, 0), box(-t / 2 + c, t / 2 - c, 0, c, -w, -c), box(-t / 2 + c, t / 2 - c, h - c, h, -w, -c)];
    const shell = aged(matte('#17181a', 0.45), [w, h], { chip: 0, scratch: 1.4 }), tape = new RoundedBoxGeometry(t - 0.04, h - 0.04, w - 0.03, 3, 0.02).translate(0, h / 2, -w / 2 - 0.005);
    const window_ = box(t / 2 - 0.0195, t / 2 - 0.018, h * 0.3, h * 0.7, -w + 0.06, -w + 0.4), glass = matte('#34383d', 0.12);
    return make(() => [mesh(wall[0], [face, side, card]), mesh(wall[1], card), mesh(wall[2], [card, side, card]), mesh(wall[3], card), mesh(wall[4], card), Object.assign(new THREE.Group(), { name: 'in' }).add(mesh(tape, shell), mesh(window_, glass))],
      (g) => { const o = g.getObjectByName('in')!; return (k) => { o.position.z = -size.reach! * k; }; });
  }

  const art = print(paint(1.2, 1.2, insert(read, front, icon)), [w, h], { chip: 0.25, fade: 0.15 }), tray = matte('#141416', 0.35), side = print(spineMap('#ffffff', '#111113', t - 0.03, h - 0.02), [t, h], { chip: 0.2 });
  const booklet = box(0.012, t / 2 - 0.014, 0.025, h - 0.025, -w + 0.03, -0.14), base = box(-t / 2 + 0.022, -0.01, 0.034, h - 0.034, -w + 0.04, -0.016);
  const strip = new THREE.PlaneGeometry(t - 0.03, h - 0.02).translate(0, h / 2, -0.008), shell = box(-t / 2, t / 2, 0, h, -w, 0), clear = aged(plastic('#ffffff', 0.12), [w, h], { chip: 0, scratch: 2.2 });
  const broken = new THREE.PlaneGeometry(0.5, 0.5).rotateY(Math.PI / 2).translate(t / 2 + 0.001, h - 0.25, -w + 0.25), split = new THREE.MeshBasicMaterial({ map: paint(0.5, 0.5, crack(roll), 500), transparent: true, depthWrite: false });
  const cd = new THREE.CircleGeometry(0.6, 64).rotateY(Math.PI / 2).translate(0.002, h / 2, -0.78), foil = aged(silver(), [1.2, 1.2], { chip: 0, scratch: 1.5 });
  return make(() => { const s = mesh(shell, clear, false); s.renderOrder = 2; return [mesh(booklet, [art, tray, tray]), mesh(base, tray), mesh(strip, side, false), Object.assign(new THREE.Group(), { name: 'in' }).add(mesh(cd, foil)), s, Object.assign(mesh(broken, split, false), { renderOrder: 3 })]; },
    (g) => { const o = g.getObjectByName('in')!; return (k) => { o.position.z = -size.reach! * k; }; });
}
