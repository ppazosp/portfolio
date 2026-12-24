// The steel shelf: scroll it for ever, take something off it, put it back.
//
// `s` is how far the shelf has been scrolled and only ever grows or shrinks;
// each item's place is its fixed offset minus `s`, wrapped to the length of
// the loop. Every item also has `p`, from 0 (standing on the shelf) to 1 (in
// the air in front of it). Only the item in `open` heads for 1, all others
// head for 0, so swapping, closing or dragging halfway through needs no care.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { paint, saying, star } from './art';
import { chromeMark } from './mark';
import { build, type Model, type Size } from './objects';
import type { Read } from './types';
import { brushed, dice, softShadows } from './wear';

interface Copy { m: Model; size: Size; c: number; slot: number; group: THREE.Group; slide?: (k: number) => void; ghost: THREE.Mesh; blob: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; turn: number; before: number; after: number; p: number; lift: number; pull: number; layer: number }
/** A quote standing on the steel in cut-out letters, next to the item it came from. */
interface Sign { of: Copy; c: number; group: THREE.Group; face: THREE.MeshBasicMaterial; shown: number }

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, x: number) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const mod = (x: number, n: number) => ((x % n) + n) % n;
const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));

export async function mount(root: HTMLElement) {
  const $ = <T extends HTMLElement>(q: string) => root.querySelector<T>(q)!;
  const stage = $('.shelf'), canvas = $<HTMLCanvasElement>('canvas'), column = $('.shelf-column'), under = $('.shelf-under'), note = $('.shelf-note'), tip = $('.shelf-tip');
  const reads: Read[] = JSON.parse($('.reads-data').textContent!);
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); // throws without WebGL: the page then shows the plain list
  softShadows(); gl.toneMapping = THREE.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  await Promise.all(["400 40px 'Geist Serif'", "600 40px 'Geist'"].map((f) => document.fonts.load(f)));
  // one at a time, handing the page back in between so it never stutters
  const models: Model[] = []; for (const r of reads) { models.push(await build(r)); await new Promise((next) => setTimeout(next)); }

  const sayings = new Map(reads.filter((r) => r.quote).map((r) => [r.id, saying(r.quote!, `from ${r.title}`)]));

  const calm = matchMedia('(prefers-reduced-motion: reduce)'), night = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : night.matches; };
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(25, 1, 0.1, 60), glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: paint(1, 1, star, 256), blending: THREE.AdditiveBlending, transparent: true, depthTest: false }));
  const mark = { ...chromeMark(), c: 0 }; scene.add(mark.group);
  let copies: Copy[] = [], signs: Sign[] = [], placed = false, W = 0, top = 0, stageH = 0, H = 0, unit = 1, dist = 1, narrow = false, dark = false, rest = 0.4;
  let L = 1, s = 0, v = 0, aim: number | null = null, open: Copy | null = null, hover: Copy | null = null, spin = 0;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };

  // ---- the shelf and its light ---------------------------------------------

  const key = new THREE.DirectionalLight('#fff1df', 1.5), rim = new THREE.DirectionalLight('#cfe1ff', 0.8), fill = new THREE.HemisphereLight('#ffffff', '#b9bcc2', 0.9), run = { value: 0 };
  key.position.set(4.5, 8, 8); rim.position.set(-7, 5, -2.5); key.castShadow = true; key.shadow.normalBias = 0.014; key.shadow.bias = -0.0006;
  for (const l of [key, rim, fill, glint]) l.layers.enable(1);
  glint.layers.set(1); glint.renderOrder = 9; glint.visible = false;
  scene.add(key, key.target, rim, fill, glint);

  // a steel ledge with a rolled front edge, long enough to leave both sides of any screen
  const RISE = 0.07; // how far above the shelf you stand, as a share of the distance to it
  const BACK = 2.42; // quotes stand at the back edge, clear of the bright steel
  const DEEP = 2.5, THICK = 0.13, LIP = 0.3;
  const profile = new THREE.Shape(); profile.moveTo(-DEEP, 0); profile.lineTo(LIP - THICK / 2, 0); profile.absarc(LIP - THICK / 2, -THICK / 2, THICK / 2, Math.PI / 2, -Math.PI / 2, true); profile.lineTo(-DEEP, -THICK);
  const steel = brushed(new THREE.MeshPhysicalMaterial({ color: '#e6e8eb', metalness: 1, roughness: 0.2, clearcoat: 0.35, clearcoatRoughness: 0.12 }), run);
  const ledge = new THREE.Mesh(new THREE.ExtrudeGeometry(profile, { depth: 80, bevelEnabled: false, curveSegments: 24 }).rotateY(-Math.PI / 2).translate(40, 0, 0), steel);
  scene.add(ledge);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(80, DEEP + LIP - THICK / 2).rotateX(-Math.PI / 2).translate(0, 0.004, (LIP - THICK / 2 - DEEP) / 2), new THREE.ShadowMaterial({ opacity: 0.4 }));
  catcher.receiveShadow = true; catcher.renderOrder = 1; scene.add(catcher);
  // what stands on polished steel shows in it, smeared a little by the brushing
  const mirror = new Reflector(new THREE.PlaneGeometry(80, DEEP + LIP - THICK / 2), { textureWidth: 1024, textureHeight: 512, multisample: 4, shader: {
    name: 'BrushedMirror', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vP; void main() { vP = textureMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; varying vec4 vP;
      void main() { vec2 uv = vP.xy / vP.w; vec4 c = vec4(0.0); for (int i = -4; i <= 4; i++) c += texture2D(tDiffuse, uv + vec2(0.0, float(i) * 0.006)); c /= 9.0;
        if (c.a < 0.004) discard; gl_FragColor = vec4(c.rgb / c.a, c.a * 0.42);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  } });
  (mirror.material as THREE.ShaderMaterial).transparent = true; (mirror.material as THREE.ShaderMaterial).depthWrite = false;
  mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, 0.002, (LIP - THICK / 2 - DEEP) / 2); scene.add(mirror);
  const drawMirror = mirror.onBeforeRender;
  mirror.onBeforeRender = function (...a) { ledge.visible = catcher.visible = false; drawMirror.apply(this, a); ledge.visible = catcher.visible = true; };
  // the shadow it drops on the page
  const drop = new THREE.Mesh(new THREE.PlaneGeometry(80, 0.4).translate(0, -0.2, 0), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: paint(0.04, 1, (g, w, h) => { const f = g.createLinearGradient(0, 0, 0, h); for (let k = 0; k <= 8; k++) f.addColorStop(k / 8, `rgb(0 0 0 / ${0.34 * (1 - k / 8) ** 2.4})`); g.fillStyle = f; g.fillRect(0, 0, w, h); }, 128) }));
  drop.position.set(0, -THICK + 0.02, 0.1); scene.add(drop);

  // the room the steel reflects: the same five tones as the mark's chrome
  const contact = paint(1, 1, (g, w, h) => { g.filter = 'blur(14px)'; g.fillStyle = '#000'; g.fillRect(30, 30, w - 60, h - 60); }, 128);
  function room() {
    const [sky, light, mid, line, ground] = dark ? ['#4c5057', '#6b7077', '#26292e', '#060708', '#15171a'] : ['#e8eaec', '#eceef0', '#d2d6db', '#23262a', '#b3b8be'];
    const wall = paint(1, 1, (g, w, h) => { const f = g.createLinearGradient(0, 0, 0, h); [[0, sky], [0.3, light], [0.505, mid], [0.53, line], [0.57, line], [0.61, mid], [0.7, ground], [1, light]].forEach(([k, c]) => f.addColorStop(k as number, c as string)); g.fillStyle = f; g.fillRect(0, 0, w, h); }, 256);
    const set = new THREE.Scene(), lamp = (x: number, y: number, z: number, w: number, h: number, power: number, color = '#ffffff') => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 0, 0); set.add(o); };
    set.add(new THREE.Mesh(new THREE.SphereGeometry(20, 48, 32), new THREE.MeshBasicMaterial({ map: wall, side: THREE.BackSide })));
    // a four-pane window behind you, a long softbox overhead, a cool strip to each side
    const k = dark ? 0.8 : 1; for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) lamp(-7 + x * 1.35, 3.4 + y * 3, 11, 2.4, 2.7, 7 * k, '#fff3e2');
    lamp(2, 12, 2, 15, 3, 5 * k); lamp(12, 3, 5, 1.1, 9, 6 * k, '#dbe8ff'); lamp(-13, 3, -2, 1.4, 9, 5 * k, '#dbe8ff'); lamp(6, 3, -12, 8, 1.2, 4 * k); lamp(10, 2, 12, 5, 8, dark ? 1.8 : 1, '#fff6ea');
    const pm = new THREE.PMREMGenerator(gl); scene.environment?.dispose(); scene.environment = pm.fromScene(set, 0.012).texture; pm.dispose(); wall.dispose(); set.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); } });
    scene.environmentIntensity = dark ? 0.85 : 0.68; key.intensity = dark ? 3.1 : 2.3; rim.intensity = dark ? 1.5 : 0.7; fill.intensity = dark ? 0.55 : 0.75; drop.visible = !dark; (catcher.material as THREE.ShadowMaterial).opacity = dark ? 0.62 : 0.34; for (const g of signs) { g.face.color.set(dark ? '#f2f2f3' : '#121214'); }
  }

  // ---- layout --------------------------------------------------------------

  function layout() {
    dark = isDark(); W = stage.clientWidth; narrow = W < 720; stageH = stage.clientHeight; top = -canvas.offsetTop; H = canvas.offsetHeight;
    gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(W, H, false);
    unit = narrow ? 104 : 138;                                             // pixels per 100 mm on the shelf
    const view = H / unit, foot = (H - top - stageH + (narrow ? 34 : 46)) / unit; // where the shelf sits, from the bottom of the canvas
    dist = view / 2 / Math.tan(cam.fov * Math.PI / 360); cam.aspect = W / H;
    const mid = view / 2 - foot; cam.position.set(0, mid + dist * RISE, dist); cam.lookAt(0, mid, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const half = W / unit * 0.62 + 1; Object.assign(key.shadow.camera, { left: -half, right: half, top: 5, bottom: -4, near: 0.5, far: 24 }); key.shadow.camera.updateProjectionMatrix();
    key.shadow.mapSize.set(Math.min(4096, Math.round((half * 2 / 9) * 1024)), 1024); key.shadow.map?.dispose(); key.shadow.map = null;
    // Each thing stands on the shelf once. A few of them turn to face you, stand in
    // pairs and share out the room that is left; a full shelf closes up, spines out.
    // The mark stands at the join, where the end meets the beginning.
    const full = smooth(7, 20, models.length), crooked = dice('shelf'); rest = lerp(0.68, 0.04, full);
    const turns = models.map((m) => rest + lerp((m.size.w > 2 ? 0.2 : 0) + (crooked() - 0.5) * 0.3, 0, full));
    const slots = models.map((m, k) => m.size.t * Math.cos(turns[k]) + m.size.w * Math.sin(turns[k]) + lerp(0.3, 0.02, full)), wide = (m: Model) => (sayings.has(m.read.id) ? sayings.get(m.read.id)!.w / (1 + BACK / dist) + 0.4 : 0);
    const end = mark.w + 0.5, natural = end + slots.reduce((a, b) => a + b, 0) + models.reduce((a, m) => a + wide(m), 0);
    // long enough that nothing is ever seen at both ends; what stands deeper needs more
    L = Math.max(natural, ...models.map((m, k) => (W / unit) * (1 + (m.size.w * Math.cos(turns[k])) / dist) + slots[k] + 0.2), ...models.map((m) => W / unit + wide(m) + 0.2));
    let pair = false; const breaks = models.map((m, k) => { const stop = !!wide(m) || pair || k === models.length - 1; pair = !stop; return stop ? 1 : 0.2; });
    const air_ = (L - natural) / (breaks.reduce((a, b) => a + b, 0) + 1);
    for (const c of copies) { scene.remove(c.group, c.blob); c.blob.material.dispose(); }
    for (const g of signs) { scene.remove(g.group); g.face.dispose(); }
    copies = []; signs = []; let x = 0;
    models.forEach((m, k) => {
      const { w, h, t } = m.size, body = m.copy();
      // while it is in the air something must still throw its shadow on the shelf
      const ghost = new THREE.Mesh(new THREE.BoxGeometry(t, h, w).translate(0, h / 2, -w / 2), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); ghost.castShadow = true; ghost.visible = false; ghost.raycast = () => {}; body.group.add(ghost);
      const blob = new THREE.Mesh(new THREE.PlaneGeometry(t + 0.3, w + 0.3).rotateX(-Math.PI / 2).translate(0, 0, -w / 2), new THREE.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false })); blob.renderOrder = 1; blob.position.y = 0.006;
      const copy: Copy = { m, size: m.size, c: x + slots[k] / 2, slot: slots[k], ...body, ghost, blob, turn: turns[k], before: k ? wide(models[k - 1]) + air_ * breaks[k - 1] : air_, after: wide(m) + air_ * breaks[k], p: 0, lift: 0, pull: 0, layer: 0 };
      copy.group.traverse((o) => { o.userData.copy = copy; }); scene.add(copy.group, blob); copies.push(copy); x += slots[k];
      if (wide(m)) { const g = sign(copy, x + wide(m) / 2 - 0.1); signs.push(g); scene.add(g.group); x += wide(m); }
      x += air_ * breaks[k];
    });
    mark.c = x + end / 2;
    // it opens on the middle of the collection, or on a phone at its first pair
    if (!placed) { placed = true; s = (narrow ? slots[0] + air_ * breaks[0] / 2 : (x - air_) / 2) - (calm.matches ? 0 : 5 / 2.4); }
    open = hover = null; aim = null; v = 0; show(null); (narrow ? under : column).append(note); note.removeAttribute('style'); room(); wake();
  }
  function sign(of: Copy, c: number): Sign {
    const { map, w, h } = sayings.get(of.m.read.id)!, group = new THREE.Group(), face = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), face); o.position.z = -BACK; o.renderOrder = 2; o.castShadow = true; o.userData.copy = of; // all of it takes the pointer, not only the ink
    o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide }); group.add(o);
    return { of, c, group, face, shown: 1 };
  }
  const at = (c: { c: number }) => mod(c.c - s + L / 2, L) - L / 2;

  /** Size and place of something in the air: d from the camera, and pixels from the middle of the page. */
  function air({ w, h, t, reach = 0 }: Size) {
    const yaw = narrow ? 0.26 : 0.3, body = w * Math.cos(yaw) + t * Math.sin(yaw), wide = body + reach * Math.cos(yaw);
    const zoom = Math.max(Math.min(1.42, (stageH * 0.89) / (h * unit), narrow ? (W * 0.66) / (wide * unit) : 9), Math.min(1, (stageH * 0.5) / (h * unit)));
    const px = wide * unit * zoom, left = narrow ? -px / 2 : -300;
    return { yaw, d: dist / zoom, x: left / unit / zoom + body / 2, y: (H / 2 - top - stageH * (narrow ? 0.49 : 0.505)) / unit / zoom, px, left, right: narrow ? px / 2 : Math.max(300, left + px + 44 + 250) };
  }

  const q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), UP = THREE.Object3D.DEFAULT_UP, ACROSS = new THREE.Vector3(1, 0, 0), a0 = new THREE.Vector3(), a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), mid = new THREE.Vector3();
  function pose() {
    scene.environmentRotation.y = s * 0.07; run.value = s;
    const places = new Map<{ c: number }, number>([...copies, ...signs, mark].map((c) => [c, at(c)])), out = copies.filter((c) => c.p > 0);
    const tilt = Math.atan(RISE);
    glint.visible = false;
    for (const m of models) { m.holo.value = 0.03; m.shift.value = s * 0.09; }
    // neighbours make room for whatever is out, and close up on the gap it leaves
    const parted = (c: { c: number }) => { let x = 0; for (const o of out) if (o !== c) { const f = air(o.size), k = smooth(0.02, 0.5, o.p); x += places.get(c)! < places.get(o)! ? Math.min(1.2, f.left / unit - 0.35 + o.slot / 2 + o.before) * k : Math.max(-1.6, f.right / unit + 0.35 - o.slot / 2 - o.after) * k; } return x; };
    for (const g of signs) { g.shown = 1 - smooth(0, 0.35, g.of.p); g.group.visible = g.shown > 0.01; g.group.position.x = (places.get(g)! + parted(g)) * (1 + BACK / dist); g.face.opacity = g.shown; }
    mark.group.position.set(places.get(mark)! + parted(mark), 0, -0.55); mark.group.rotation.y = -0.25 - Math.atan(mark.group.position.x / dist) * 1.6;
    for (const c of copies) {
      let x = places.get(c)!; const { w, h } = c.size;
      x += parted(c);
      const up = smooth(0, 0.22, c.p), out_ = smooth(0.1, 0.42, c.p), go = smooth(0.27, 0.84, c.p), turn = smooth(0.3, 1, c.p), f = c.p > 0 ? air(c.size) : null;
      const look = Math.atan(x / dist), face = -c.turn - look * 0.9; // turned to the reader, so both ends of the shelf show the same faces
      // It comes out spine first, then opens to its front and swings a touch too far.
      // The front stays in sight the whole way, however it is dragged: the backs are blank.
      const held = f ? clamp(f.yaw - Math.PI / 2 + ptr.x * 0.3 + (c === open ? spin : 0) - 0.3 * Math.sin(Math.PI * smooth(0.55, 1, c.p)), -2.75, -0.14) : 0;
      const yaw = f ? lerp(lerp(face, held, turn), -0.16 - look * (1 - go), 0.8 * Math.sin(Math.PI * smooth(0.24, 0.8, c.p))) : face;
      // The way a hand takes a book: a finger hooks the head of the spine and tips it
      // forward on its bottom edge, then it is drawn out by the spine and lifted away.
      // One that stands turned leans towards you more than along its own spine.
      const tip = Math.max(c.lift * 0.15, up * 0.23), drawn = c.lift * 0.05 + out_ * w * 0.5;
      mid.set(0, h / 2, -w / 2);
      a0.copy(mid).applyAxisAngle(UP, face); a1.set(x - a0.x, 0, -0.02 - (w * Math.cos(face)) / 2 - a0.z); // where its bottom edge stands
      const own = tip * Math.cos(face) ** 6, near = tip - own;
      a0.copy(mid).applyAxisAngle(ACROSS, own).add(a2.set(0, 0, drawn)).applyAxisAngle(UP, face).applyAxisAngle(ACROSS, near).add(a1);
      q.setFromAxisAngle(ACROSS, near * (1 - go) + (f ? (-tilt + ptr.y * 0.1) * go : 0)).multiply(q1.setFromAxisAngle(UP, yaw)).multiply(q1.setFromAxisAngle(ACROSS, own * (1 - go)));
      if (f) { a1.set(f.x, f.y, -f.d).applyQuaternion(cam.quaternion).add(cam.position); a0.lerp(a1, go); a0.y += Math.sin(go * Math.PI) * 0.12; }
      c.group.quaternion.copy(q); c.group.position.copy(a0).sub(mid.applyQuaternion(q));
      c.slide?.(smooth(0.72, 1, c.p)); c.blob.position.x = c.group.position.x; c.blob.position.z = c.group.position.z; c.blob.rotation.y = yaw; c.blob.material.opacity = (dark ? 0.75 : 0.5) * (1 - out_) * (1 - c.lift * 0.35); c.blob.visible = out_ < 1;
      if (f) {
        c.m.holo.value = Math.max(c.m.holo.value, lerp(0.03, 0.17, go) * (1 - 0.7 * smooth(0.8, 1, c.p))); c.m.shift.value = s * 0.09 * (1 - go) + (turn * 0.95 + ptr.x * 0.5 + ptr.y * 0.15 + spin * 0.4) * go;
        // one glint as it lands
        const g = c === open ? smooth(0.8, 0.9, c.p) * (1 - smooth(0.9, 1, c.p)) : 0;
        if (g > 0.01) { glint.visible = true; glint.position.set((f.left + 8) / unit * (f.d / dist), f.y + h * 0.46, -f.d + 0.6).applyQuaternion(cam.quaternion).add(cam.position); glint.scale.setScalar(g * 0.95); glint.material.rotation = c.p * 1.6; }
      }
    }
  }

  // ---- taking and putting back ---------------------------------------------

  function show(c: Copy | null) {
    note.classList.toggle('on', !!c); under.classList.toggle('on', !!c); stage.classList.toggle('held', !!c); if (!c) return;
    const r = c.m.read, set = (k: string, t = '') => { note.querySelector(k)!.textContent = t; };
    set('h3', r.title); set('.sub', r.subtitle); set('.by', `${r.by}, ${r.year}`); set('.quote', r.quote && `\u201c${r.quote}\u201d`); set('.words', r.note);
    const links = note.querySelector('.links')!; links.replaceChildren();
    const link = (text: string, href: string) => { const a = document.createElement('a'); a.className = 'hl'; a.href = href; a.textContent = text; links.append(a); };
    if (r.url) link({ book: 'See the book', paper: 'Read the paper', page: 'Open the page', film: 'Watch it', video: 'Watch it', audio: 'Listen to it' }[r.kind], r.url);
    if (r.essay) link(`I wrote about it: ${r.essay.title}`, r.essay.href);
    if (!narrow) { const f = air(c.size); note.style.left = `${f.px + 44}px`; note.style.width = `${f.right - f.left - f.px - 44}px`; }
  }
  function pick(c: Copy) {
    if (open === c) return put();
    open = c; hover = null; spin = 0; aim = s + at(c); v = 0; label(null); show(c); wake();
  }
  function put() { if (!open) return; open = null; aim = null; spin = 0; show(null); wake(); }
  const nearest = (id: string) => copies.filter((c) => c.m.read.id === id).sort((a, b) => Math.abs(at(a)) - Math.abs(at(b)))[0];
  function step(dir: number) {
    if (!open) { v += dir * 5; return wake(); }
    const from = at(open); pick(copies.filter((c) => c !== open).sort((a, b) => mod((at(a) - from) * dir, L) - mod((at(b) - from) * dir, L))[0]);
  }

  // ---- input ---------------------------------------------------------------

  const ray = new THREE.Raycaster(); ray.layers.enable(1);
  const under_ = (ev: PointerEvent): Copy | null => {
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, 1 - (ev.clientY - r.top) / r.height * 2), cam);
    return ray.intersectObjects([...copies, ...signs.filter((g) => g.shown > 0.5)].map((c) => c.group), true)[0]?.object.userData.copy ?? null;
  };
  let drag: { x: number; y: number; last: number; t: number; v: number; moved: boolean; touch: boolean } | null = null;
  const inNote = (ev: Event) => !!(ev.target as HTMLElement).closest?.('a, button, .shelf-note.on');
  stage.addEventListener('pointerdown', (ev) => { if (ev.button || inNote(ev)) return; drag = { x: ev.clientX, y: ev.clientY, last: ev.clientX, t: performance.now(), v: 0, moved: false, touch: ev.pointerType === 'touch' }; });
  addEventListener('pointermove', (ev) => {
    const r = stage.getBoundingClientRect(); ptr.tx = clamp((ev.clientX - r.left) / r.width * 2 - 1, -1, 1); ptr.ty = clamp((ev.clientY - r.top) / r.height * 2 - 1, -1, 1);
    if (drag) {
      if (!drag.moved && Math.abs(ev.clientX - drag.x) > 5) { drag.moved = true; stage.setPointerCapture(ev.pointerId); stage.classList.add('drag'); aim = open ? aim : null; hover = null; label(null); }
      if (drag.moved) {
        const dx = ev.clientX - drag.last, now = performance.now(), dt = Math.max(8, now - drag.t) / 1000;
        if (open) { const y = air(open.size).yaw - Math.PI / 2; spin = clamp(spin + dx * 0.011, -2.75 - y, -0.14 - y); } else { s -= dx / unit; drag.v = lerp(drag.v, -dx / unit / dt, 0.4); }
        drag.last = ev.clientX; drag.t = now;
      }
      wake();
    } else if (ev.pointerType === 'mouse' && stage.contains(ev.target as Node)) {
      const c = inNote(ev) ? null : under_(ev); hover = c === open ? null : c; stage.classList.toggle('can', !!c); label(hover, ev.clientX - r.left, ev.clientY - r.top); wake();
    } else if (open) wake();
  });
  const release = (ev: PointerEvent) => {
    if (!drag) return; const d = drag; drag = null; stage.classList.remove('drag');
    if (d.moved) { if (!open) v = performance.now() - d.t > 90 ? 0 : clamp(d.v, -14, 14); return wake(); }
    if (ev.type === 'pointercancel' || Math.abs(ev.clientY - d.y) > 8) return;
    const c = under_(ev); if (c) pick(c); else put();
  };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);
  stage.addEventListener('pointerleave', () => { if (!drag) { hover = null; label(null); wake(); } });
  stage.addEventListener('wheel', (ev) => {
    const d = ev.shiftKey && !ev.deltaX ? ev.deltaY : Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : 0; if (!d) return; // up and down still scroll the page
    ev.preventDefault(); if (open) { if (Math.abs(d) < 12) return; put(); }
    aim = null; v = 0; s += d / unit; label(null); wake();
  }, { passive: false });
  addEventListener('keydown', (ev) => { if (ev.key === 'Escape') put(); });
  root.querySelectorAll<HTMLButtonElement>('.shelf-items button').forEach((b) => {
    b.addEventListener('focus', () => { if (open) return; hover = nearest(b.dataset.id!); aim = s + at(hover); v = 0; wake(); });
    b.addEventListener('blur', () => { hover = null; wake(); });
    b.addEventListener('click', () => { const id = b.dataset.id!; if (open?.m.read.id === id) put(); else pick(nearest(id)); });
  });
  root.querySelectorAll<HTMLButtonElement>('.reads-arrows button').forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.dir))));
  $('.back-on').addEventListener('click', put);
  function label(c: Copy | null, x = 0, y = 0) {
    tip.classList.toggle('on', !!c); if (!c) return; tip.textContent = c.m.read.title;
    tip.style.transform = `translate(${clamp(x + 14, 8, W - tip.offsetWidth - 8)}px, ${y + 20}px)`;
  }

  // ---- loop: draws only while something moves ------------------------------

  let raf = 0, last = 0, awake = 0, seen = false, entered = false;
  function wake(ms = 400) { awake = Math.max(awake, performance.now() + ms); if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function draw() {
    // the shelf first, then whatever is in the air, so it never cuts through its neighbours
    let out = false; for (const c of copies) { const l = c.p > 0.3 ? 1 : 0; if (l) out = true; if (c.layer !== l) { c.layer = l; c.group.traverse((o) => o.layers.set(l)); c.ghost.layers.set(0); c.ghost.visible = !!l; } }
    gl.autoClear = true; cam.layers.set(0); gl.render(scene, cam);
    if (out) { gl.autoClear = false; gl.clearDepth(); cam.layers.set(1); gl.render(scene, cam); cam.layers.set(0); }
  }
  function tick(now: number) {
    raf = 0; const dt = clamp((now - last) / 1000, 0.001, 0.04), still = calm.matches; last = now;
    if (still) { ptr.x = ptr.y = v = 0; if (aim !== null) { s = aim; aim = null; } } else {
      if (aim !== null) { s = damp(s, aim, 5, dt); if (Math.abs(aim - s) < 0.0005) { s = aim; aim = null; } } else if (!drag) { s += v * dt; v *= Math.exp(-2.4 * dt); if (Math.abs(v) < 0.01) v = 0; }
      ptr.x = damp(ptr.x, ptr.tx, 6, dt); ptr.y = damp(ptr.y, ptr.ty, 6, dt); if (!drag && spin) { const home = Math.round(spin / (Math.PI * 2)) * Math.PI * 2; spin = damp(spin, home, 4, dt); if (Math.abs(spin - home) < 0.001) spin = 0; }
    }
    let moving = !!v || aim !== null || !!drag || !!spin || (!!open && Math.abs(ptr.x - ptr.tx) + Math.abs(ptr.y - ptr.ty) > 0.004);
    for (const c of copies) {
      const to = c === open ? 1 : 0; if (c.p !== to) { c.p = still ? to : to ? Math.min(1, c.p + dt / 1.5) : Math.max(0, c.p - dt / 0.9); moving = true; }
      const l = c === hover ? 1 : 0; if (still) { c.lift = l; c.pull = 0; } else {
        // a little weight: it gives, swings slightly past, and drops back flat on the steel
        c.pull += ((l - c.lift) * 150 - c.pull * 17) * dt; c.lift += c.pull * dt; if (c.lift < 0) { c.lift = 0; c.pull *= -0.18; }
        if (Math.abs(c.lift - l) + Math.abs(c.pull) > 0.004) moving = true; else { c.lift = l; c.pull = 0; }
      }
    }
    pose(); draw(); if (moving || now < awake) raf = requestAnimationFrame(tick);
  }

  layout();
  new IntersectionObserver(([en]) => { seen = en.isIntersecting; if (!seen) return; if (!entered) { entered = true; if (!calm.matches) v = 5; } wake(); }).observe(stage); // glides in once
  let timer = 0; new ResizeObserver(() => { if (stage.clientWidth !== W) { clearTimeout(timer); timer = window.setTimeout(layout, 120); } }).observe(stage);
  const theme = () => { if (isDark() !== dark) { dark = isDark(); room(); wake(); } };
  new MutationObserver(theme).observe(document.documentElement, { attributeFilter: ['data-theme'] }); night.addEventListener('change', theme);
  canvas.addEventListener('webglcontextlost', () => root.classList.add('flat'));
  // compile off the main thread, once for the screen and once for the reflection
  pose(); await gl.compileAsync(scene, cam); gl.setRenderTarget(mirror.getRenderTarget()); const reflected = gl.compileAsync(scene, cam); gl.setRenderTarget(null); await reflected;
  pose(); draw(); // the slow first frame, while the page is still showing its own shelf
  root.classList.add('ready');
}
