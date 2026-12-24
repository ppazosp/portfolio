// The object each kind of read becomes, at true size: 1 unit is 100 mm.
// Origin: bottom front edge of the spine. The spine faces +z, the front faces
// +x and the body runs back to -z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { disc, image, insert, leaves, paint, paperPage, picture, sleeve, spineText } from './art';
import { laptop } from './laptop';
import { block, cover, roundSpine, solid, steps } from './solid';
import { dice, real } from './surface';
import { marks, type Marks } from './wear';
import type { Read } from './types';

/** w: front width, h: height, t: spine thickness, reach: how far what is inside slides out, drop: how far it hangs below itself once open. */
export interface Size { w: number; h: number; t: number; reach?: number; drop?: number }
export interface Model {
  read: Read; size: Size;
  /** A copy to stand on the shelf. `slide` pulls out what is inside, or opens it (0 to 1). */
  copy(): { group: THREE.Group; slide?: (k: number) => void };
}

const SIZES: Record<Exclude<Read['kind'], 'book'>, Size> = {
  paper: { w: 2.1, h: 2.97, t: 0.1 },   // A4 in a report cover
  page: { w: 1.35, h: 1.9, t: 0.15 },   // software case
  film: { w: 1.35, h: 1.9, t: 0.14, reach: 0.5 }, // DVD case
  video: { w: 1.03, h: 1.87, t: 0.25, reach: 0.42 }, // VHS sleeve
  audio: { w: 1.42, h: 1.25, t: 0.1, reach: 0.62 },  // jewel case
  laptop: { w: 3.041, h: 2.15, t: 0.113, drop: 0.95 }, // MacBook Air, 13-inch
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
/** Printed and laminated: matte film is soft and even, gloss is a hard clear coat. */
const laminate = (map: THREE.Texture | null, finish: Read['finish'], o: Skin = {}) => new THREE.MeshPhysicalMaterial({ map, ...(finish === 'gloss' ? { roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.1 } : { roughness: 0.58, clearcoat: 0.3, clearcoatRoughness: 0.42 }), ...o });
const plastic = (color: string, opacity: number) => new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide, depthWrite: false });
const silver = () => new THREE.MeshPhysicalMaterial({ map: paint(1.2, 1.2, disc), transparent: true, side: THREE.DoubleSide, roughness: 0.2, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.03 });
const matte = (color: string, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness });

export async function build(read: Read): Promise<Model> {
  const size = sizeOf(read), { w, h, t } = size;
  const [front, spine, icon] = await Promise.all([image(read.front), image(read.spine), image(read.icon)]);
  const wear = read.wear, roll = dice(read.id), seeds = dice(`${read.id} surfaces`);
  const set = <M extends THREE.MeshStandardMaterial>(m: M, on: [number, number] = [w, h], use?: Partial<Marks>, under?: string) => real(m, on, seeds(), use && wear ? marks({ size: on, ...use }, wear, roll) : undefined, under);
  const print = (tex: THREE.Texture | null, on: [number, number] = [w, h], use: Partial<Marks> = {}, skin?: Skin, finish = read.finish) => set(laminate(tex, finish, skin), on, use);
  const spineMap = (bg = read.color, ink = read.ink, sw = t, sh = h) => (spine ? picture(spine) : paint(sw, sh, spineText(read, bg, ink, icon), 700));
  const sheets = Math.round((read.pages ?? 160) / 2), paper = new THREE.MeshStandardMaterial({ map: paint(1, h / (t * 0.8), leaves(roll, sheets, wear), Math.min(1024, sheets * 4)), roughness: 0.95 });
  const make = (parts: () => THREE.Object3D[], slide?: (g: THREE.Group) => (k: number) => void): Model => ({ read, size, copy() { const group = new THREE.Group(); group.add(...parts()); return { group, slide: slide?.(group) }; } });

  if (read.kind === 'book') {
    const soft = read.binding === 'paperback';
    // a paperback bends beside the spine, once at a corner, and down the spine itself; a jacket just rubs
    const beside = 0.1 + roll() * 0.03, fold = 0.16 + roll() * 0.1;
    const face = print(front ? picture(front) : paint(w, h, insert(read, null, icon)), [w, h], { edges: soft ? [1, 1, 1, 0.35] : [0.9, 0.9, 0.9, 0.15], creases: soft ? [{ from: [beside, 0.02], to: [beside - 0.01, h - 0.05], ink: 0.35 }, { from: [w - fold, 0], to: [w, fold * 1.25], ink: 0.8 }] : [] });
    const side = print(spineMap(), [t, h], { edges: soft ? [1.2, 0.8, 1.2, 0.8] : [1.2, 0.3, 1.2, 0.3], smudges: 0.5, creases: soft ? [{ from: [t * 0.36, 0.03], to: [t * 0.4, h - 0.02], ink: 0.55 }, { from: [t * 0.66, h * 0.2], to: [t * 0.62, h - 0.01], ink: 0.4 }] : [] });
    const plain = print(null, [w, h], {}, { color: read.color }), rim = soft ? set(matte('#f1eee6', 0.9)) : print(null, [w, h], { edges: [0, 0, 0, 0] }, { color: read.color }), lining = set(matte(soft ? '#f3f0e8' : '#e9e5db', 0.92));
    // a card cover is scored where it opens and has learnt to lift; a board has the groove it hinges on
    const turned = (r: number): [number, number] => [0.01 + r * wear * (0.6 + roll() * 0.6), 0.01 + r * wear * (0.6 + roll() * 0.6)];
    const bend = (side_: number) => (u: number, v: number) => (soft ? (0.007 + 0.03 * wear * (0.7 + 0.3 * Math.sin((v / h) * 3))) * side_ * (u / w) ** 2.4 - 0.0016 * Math.exp(-(((u - 0.075) / 0.008) ** 2)) : -0.009 * Math.exp(-(((u - 0.062) / 0.022) ** 2)));
    if (soft) {
      const c = 0.006, us = steps(0, 1, 8), vs = steps(0, h, 12);
      const back = solid([{ us, vs, mat: 0, at: (k, v) => [(k - 0.5) * t, v, 0] }, { us, vs: [0, 1], mat: 1, at: (k, s) => [(k - 0.5) * t, h, -s * c] }]);
      const lid = cover({ x: t / 2, dir: 1, z0: 0, w, h, thick: c, corner: turned(0.03), bend: bend(1) }), under = cover({ x: -t / 2, dir: -1, z0: 0, w, h, thick: c, corner: turned(0.03), bend: bend(0.4) });
      const pages = block({ t: t - c * 2, h: h - 0.012, y0: 0.006, z0: -0.024, z1: -w + 0.012, hollow: 0, roll, loose: 0.003 + 0.007 * wear });
      // the cut edge of the card is thinner than the shadows can resolve, so it takes none
      const none = new THREE.MeshBasicMaterial({ visible: false }), edge = (g: THREE.BufferGeometry) => mesh(g, [none, rim, none], false);
      return make(() => [mesh(back, [side, rim]), mesh(lid, [face, none, lining]), edge(lid), mesh(under, [plain, none, lining]), edge(under), mesh(pages, paper)]);
    }
    const b = 0.028, { g, bulge } = roundSpine(t, h, b, 0.15 + 0.4 * wear, roll); // boards overhang the page block by 3 mm
    const lid = cover({ x: t / 2, dir: 1, z0: -bulge, w: w - bulge, h, thick: b, corner: turned(0.024), bend: bend(1) }), under = cover({ x: -t / 2, dir: -1, z0: -bulge, w: w - bulge, h, thick: b, corner: turned(0.024), bend: bend(0.6) });
    const pages = block({ t: t - b * 2, h: h - 0.06, y0: 0.03, z0: -bulge - 0.03, z1: -w + 0.035, hollow: bulge * 0.8, roll, loose: 0.004 + 0.006 * wear });
    return make(() => [mesh(g, [side, plain]), mesh(lid, [face, rim, lining]), mesh(under, [plain, rim, lining]), mesh(pages, paper)]);
  }

  if (read.kind === 'laptop') { const o = laptop(size, read.color, (m, use) => set(m, [w, h], use), wear); return make(o.parts, o.open); }

  if (read.kind === 'paper') {
    const page = new THREE.MeshStandardMaterial({ map: front ? picture(front) : paint(w, h, paperPage(read)), roughness: 0.92 });
    set(page);
    const curl = (u: number, v: number) => 0.012 * (u / w) ** 2.2 * (1 + 0.3 * Math.sin((v / h) * 4)), at = { z0: -0.02, h, bend: curl };
    const leaf = cover({ ...at, x: 0.014, dir: 1, w: w - 0.035, thick: 0.03, corner: [0.02, 0.03] }), clear = cover({ ...at, x: 0.028, dir: 1, w: w - 0.02, thick: 0.003, corner: [0.05, 0.05] }), backing = cover({ ...at, x: -0.024, dir: 1, w: w - 0.02, thick: 0.008, corner: [0.05, 0.05] });
    const bar = new RoundedBoxGeometry(t, h, 0.13, 4, 0.035).translate(0, h / 2, -0.065), label = new THREE.PlaneGeometry(t * 0.8, h * 0.985).translate(0, h / 2, 0.001);
    const film = set(plastic('#ffffff', 0.1)), tint = set(plastic(read.color, 0.88), [t, h]), type = new THREE.MeshBasicMaterial({ map: paint(t * 0.8, h * 0.985, (g, a, b) => { spineText(read, 'rgb(0 0 0 / 0)', read.ink)(g, a, b); }, 700), transparent: true });
    return make(() => { const l = mesh(label, type, false); l.renderOrder = 3; return [mesh(leaf, [page, paper, paper]), mesh(clear, film, false), mesh(backing, tint), mesh(bar, tint), l]; });
  }

  if (read.kind === 'page') {
    const art = print(paint(w - 0.06, h - 0.06, insert(read, front, icon)), [w, h], { edges: [0, 0, 0, 0] }), white = matte('#e9ebee');
    const inner = box(-t / 2 + 0.02, t / 2 - 0.02, 0.03, h - 0.03, -w + 0.1, -0.02), side = print(spineMap('#f4f5f7', '#111113', t - 0.04, h - 0.06), [t, h], { edges: [0, 0, 0, 0] });
    const shell = new RoundedBoxGeometry(t, h, w, 5, 0.05).translate(0, h / 2, -w / 2), skin = set(plastic(read.color, 0.58), [w, h], { edges: [0, 0, 0, 0], hairs: 2 });
    return make(() => { const s = mesh(shell, skin); s.renderOrder = 2; return [mesh(inner, [art, side, white]), s]; });
  }

  if (read.kind === 'film') {
    const face = print(paint(w - 0.05, h - 0.05, insert(read, front, icon), 500), [w, h], { edges: [0, 0, 0, 0], hairs: 1.5 }, {}, 'gloss'), side = print(spineMap(), [t, h], { edges: [0, 0, 0, 0] }, {}, 'gloss');
    const shell = new RoundedBoxGeometry(t, h, w, 4, 0.022).translate(0, h / 2, -w / 2), black = set(matte('#0f1012', 0.42), [w, h], { edges: [0.7, 0.7, 0.7, 0.7], hairs: 1.5 }, '#5b5d61');
    const sheet = new THREE.PlaneGeometry(w - 0.05, h - 0.05, 1, 1).rotateY(Math.PI / 2).translate(t / 2 + 0.0015, h / 2, -w / 2), back = new THREE.PlaneGeometry(t - 0.03, h - 0.05).translate(0, h / 2, 0.0015);
    const cd = new THREE.CircleGeometry(0.6, 64).rotateY(Math.PI / 2).translate(0, h / 2, -0.7), foil = set(silver(), [1.2, 1.2], { edges: [0, 0, 0, 0] });
    return make(() => [mesh(shell, black), mesh(sheet, face, false), mesh(back, side, false), Object.assign(new THREE.Group(), { name: 'in' }).add(mesh(cd, foil))],
      (g) => { const o = g.getObjectByName('in')!; return (k) => { o.position.z = -size.reach! * k; }; });
  }

  if (read.kind === 'video') {
    const face = print(paint(w, h, sleeve(read, front))), side = print(spineMap('#0d0d0f', '#ffffff'), [t, h]), card = print(null, [w, h], {}, { color: '#0d0d0f' });
    const c = 0.012, wall = [box(t / 2 - c, t / 2, 0, h, -w, 0), box(-t / 2, -t / 2 + c, 0, h, -w, 0), box(-t / 2 + c, t / 2 - c, 0, h, -c, 0), box(-t / 2 + c, t / 2 - c, 0, c, -w, -c), box(-t / 2 + c, t / 2 - c, h - c, h, -w, -c)];
    const shell = set(matte('#17181a', 0.45)), tape = new RoundedBoxGeometry(t - 0.04, h - 0.04, w - 0.03, 3, 0.02).translate(0, h / 2, -w / 2 - 0.005);
    const window_ = box(t / 2 - 0.0195, t / 2 - 0.018, h * 0.3, h * 0.7, -w + 0.06, -w + 0.4), glass = matte('#34383d', 0.12);
    return make(() => [mesh(wall[0], [face, side, card]), mesh(wall[1], card), mesh(wall[2], [card, side, card]), mesh(wall[3], card), mesh(wall[4], card), Object.assign(new THREE.Group(), { name: 'in' }).add(mesh(tape, shell), mesh(window_, glass))],
      (g) => { const o = g.getObjectByName('in')!; return (k) => { o.position.z = -size.reach! * k; }; });
  }

  const art = print(paint(1.2, 1.2, insert(read, front, icon)), [w, h], { edges: [0, 0, 0, 0] }), tray = matte('#141416', 0.35), side = print(spineMap('#ffffff', '#111113', t - 0.03, h - 0.02), [t, h], { edges: [0, 0, 0, 0] });
  const booklet = box(0.012, t / 2 - 0.014, 0.025, h - 0.025, -w + 0.03, -0.14), base = box(-t / 2 + 0.022, -0.01, 0.034, h - 0.034, -w + 0.04, -0.016);
  const strip = new THREE.PlaneGeometry(t - 0.03, h - 0.02).translate(0, h / 2, -0.008), shell = box(-t / 2, t / 2, 0, h, -w, 0), clear = set(plastic('#ffffff', 0.12), [w, h], { edges: [0, 0, 0, 0], hairs: 2 });
  const cd = new THREE.CircleGeometry(0.6, 64).rotateY(Math.PI / 2).translate(0.002, h / 2, -0.78), foil = set(silver(), [1.2, 1.2], { edges: [0, 0, 0, 0] });
  return make(() => { const s = mesh(shell, clear, false); s.renderOrder = 2; return [mesh(booklet, [art, tray, tray]), mesh(base, tray), mesh(strip, side, false), Object.assign(new THREE.Group(), { name: 'in' }).add(mesh(cd, foil)), s]; },
    (g) => { const o = g.getObjectByName('in')!; return (k) => { o.position.z = -size.reach! * k; }; });
}
