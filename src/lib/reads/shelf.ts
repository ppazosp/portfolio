// The steel shelf: scroll it for ever, take something off it, put it back.
//
// `s` is how far the shelf has been scrolled and only ever grows or shrinks;
// each item's place is its fixed offset minus `s`, wrapped to the length of
// the loop. Every item also has `p`, from 0 (standing on the shelf) to 1 (in
// the air in front of it). Only the item in `open` heads for 1, all others
// head for 0, so swapping, closing or dragging halfway through needs no care.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { paint } from './art';
import { build, type Model, type Size } from './objects';
import type { Read } from './types';
import { brushed, dice, softShadows } from './surface';

interface Copy { m: Model; size: Size; c: number; slot: number; group: THREE.Group; slide?: (k: number) => void; ghost: THREE.Mesh; blob: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; turn: number; p: number; lift: number; pull: number; lag: number; layer: number }

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, x: number) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
const mod = (x: number, n: number) => ((x % n) + n) % n;
const ease = (a: number, b: number, x: number) => { x = clamp((x - a) / (b - a), 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));

export async function mount(root: HTMLElement) {
  const $ = <T extends HTMLElement>(q: string) => root.querySelector<T>(q)!;
  const stage = $('.shelf'), canvas = $<HTMLCanvasElement>('canvas'), column = $('.shelf-column'), under = $('.shelf-under'), note = $('.shelf-note');
  const reads: Read[] = JSON.parse($('.reads-data').textContent!);
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); // throws without WebGL: the page then shows the plain list
  softShadows(); gl.toneMapping = THREE.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  await Promise.all(["400 40px 'Geist Serif'", "600 40px 'Geist'"].map((f) => document.fonts.load(f)));
  // one at a time, handing the page back in between so it never stutters
  const models: Model[] = []; for (const r of reads) { models.push(await build(r)); await new Promise((next) => setTimeout(next)); }

  const calm = matchMedia('(prefers-reduced-motion: reduce)'), night = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : night.matches; };
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(25, 1, 0.1, 60);
  let copies: Copy[] = [], placed = false, W = 0, top = 0, stageH = 0, H = 0, unit = 1, dist = 1, narrow = false, dark = false, rest = 0.4;
  let L = 1, gap = 0, s = 0, v = 0, aim: number | null = null, open: Copy | null = null, hover: Copy | null = null, spin = 0;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };

  // ---- the shelf and its light ---------------------------------------------

  const key = new THREE.DirectionalLight('#fff1df', 1.5), rim = new THREE.DirectionalLight('#cfe1ff', 0.8), fill = new THREE.HemisphereLight('#ffffff', '#b9bcc2', 0.9), run = { value: 0 };
  key.position.set(4.5, 8, 8); rim.position.set(-7, 5, -2.5); key.castShadow = true; key.shadow.normalBias = 0.014; key.shadow.bias = -0.0006;
  for (const l of [key, rim, fill]) l.layers.enable(1);
  scene.add(key, key.target, rim, fill);

  // a steel ledge with a rolled front edge, long enough to leave both sides of any screen
  const RISE = 0.07; // how far above the shelf you stand, as a share of the distance to it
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

  const contact = paint(1, 1, (g, w, h) => { g.fillStyle = 'rgb(0 0 0 / 0.11)'; for (let i = 0; i < 28; i++) g.fillRect(12 + i, 12 + i, w - 24 - i * 2, h - 24 - i * 2); }, 128);
  /** The photo studio everything reflects: a plain grey sweep and a few feathered softboxes. */
  function studio() {
    const NX = 512, NY = 256, out = new Float32Array(NX * NY * 4), step_ = (a: number, b: number, x: number) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
    const box = (x: number, y: number, z: number, w: number, h: number, power: number, soft: number, tint: [number, number, number] = [1, 1, 1]) => { const n = new THREE.Vector3(x, y, z).normalize(), r = new THREE.Vector3(0, 1, 0).cross(n).normalize(); return { n, r, u: n.clone().cross(r), w: w / 2, h: h / 2, power, soft, tint }; };
    const boxes = [
      box(1, 0.5, -0.34, 1.5, 1.3, dark ? 2.2 : 2.9, 0.95),                       // to the right, wide and soft: what the covers and the lid face
      box(-1, 0.2, 0.32, 0.5, 1.7, dark ? 2.6 : 2.4, 0.3, [0.94, 0.97, 1]),      // a strip to the left, for the spines
      box(-0.55, 0.75, 1, 0.9, 0.7, dark ? 3.4 : 3.8, 0.3, [1, 0.97, 0.93]),     // the main light, behind your left shoulder
      box(0.1, 1, 0.12, 2.4, 1, dark ? 2 : 2.4, 0.4),                            // overhead
      box(0, 0.13, -1, 3.2, 0.12, dark ? 1.1 : 1.6, 0.12),                       // low at the back, for the steel
    ];
    const [low, mid_, high] = dark ? [0.02, 0.075, 0.13] : [0.42, 0.62, 0.86];
    for (let j = 0; j < NY; j++) { const up = ((j + 0.5) / NY - 0.5) * Math.PI, y = Math.sin(up), c = Math.cos(up); for (let i = 0; i < NX; i++) {
      const a = ((i + 0.5) / NX - 0.5) * Math.PI * 2, x = Math.cos(a) * c, z = Math.sin(a) * c, wall = y < 0 ? lerp(mid_, low, step_(0, 0.5, -y)) : lerp(mid_, high, step_(0, 0.9, y)), o = (j * NX + i) * 4; let r = wall, g = wall, b = wall;
      for (const l of boxes) { const d = x * l.n.x + y * l.n.y + z * l.n.z; if (d < 0.05) continue; const px = Math.abs(x * l.r.x + y * l.r.y + z * l.r.z) / d, py = Math.abs(x * l.u.x + y * l.u.y + z * l.u.z) / d, k = (1 - step_(l.w * (1 - l.soft), l.w, px)) * (1 - step_(l.h * (1 - l.soft), l.h, py)) * l.power; r += k * l.tint[0]; g += k * l.tint[1]; b += k * l.tint[2]; }
      out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 1;
    } }
    const t = new THREE.DataTexture(out, NX, NY, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.LinearSRGBColorSpace; t.needsUpdate = true; return t;
  }
  function room() {
    const pm = new THREE.PMREMGenerator(gl), sky = studio(); scene.environment?.dispose(); scene.environment = pm.fromEquirectangular(sky).texture; pm.dispose(); sky.dispose();
    scene.environmentIntensity = dark ? 0.85 : 0.68; key.intensity = dark ? 3.1 : 2.3; rim.intensity = dark ? 1.5 : 0.7; fill.intensity = dark ? 0.55 : 0.75; drop.visible = !dark; (catcher.material as THREE.ShadowMaterial).opacity = dark ? 0.55 : 0.26;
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
    // Each thing stands on the shelf once. A few of them turn to face you and
    // share out the room that is left equally; a full shelf closes up, spines out.
    const full = smooth(7, 20, models.length), crooked = dice('shelf'); rest = lerp(0.68, 0.04, full);
    const turns = models.map((m) => rest + lerp((m.size.w > 2 ? 0.2 : 0) + (crooked() - 0.5) * 0.3, 0, full));
    const slots = models.map((m, k) => m.size.t * Math.cos(turns[k]) + m.size.w * Math.sin(turns[k]) + lerp(0.3, 0.02, full)), natural = slots.reduce((a, b) => a + b, 0);
    // long enough that nothing is ever seen at both ends; what stands deeper needs more
    L = Math.max(natural, ...models.map((m, k) => (W / unit) * (1 + (m.size.w * Math.cos(turns[k])) / dist) + slots[k] + 0.2));
    gap = (L - natural) / models.length;
    for (const c of copies) { scene.remove(c.group, c.blob); c.blob.material.dispose(); }
    copies = []; let x = 0;
    models.forEach((m, k) => {
      const { w, h, t } = m.size, body = m.copy();
      // while it is in the air something must still throw its shadow on the shelf
      const ghost = new THREE.Mesh(new THREE.BoxGeometry(t, h, w).translate(0, h / 2, -w / 2), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); ghost.castShadow = true; ghost.visible = false; ghost.raycast = () => {}; body.group.add(ghost);
      const blob = new THREE.Mesh(new THREE.PlaneGeometry(t + 0.3, w + 0.3).rotateX(-Math.PI / 2).translate(0, 0, -w / 2), new THREE.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false })); blob.renderOrder = 1; blob.position.y = 0.006;
      const copy: Copy = { m, size: m.size, c: x + slots[k] / 2, slot: slots[k], ...body, ghost, blob, turn: turns[k], p: 0, lift: 0, pull: 0, lag: 0, layer: 0 };
      copy.group.traverse((o) => { o.userData.copy = copy; }); scene.add(copy.group, blob); copies.push(copy); x += slots[k];
      x += gap;
    });
    // it opens on the middle of the collection, or on a phone at its first pair
    if (!placed) { placed = true; s = (narrow ? slots[0] + gap / 2 : (x - gap) / 2); }
    open = hover = null; aim = null; v = 0; show(null); (narrow ? under : column).append(note); note.removeAttribute('style'); room(); wake();
  }
  const at = (c: { c: number }) => mod(c.c - s + L / 2, L) - L / 2;

  /** Size and place of something in the air: d from the camera, and pixels from the middle of the page. */
  function air({ w, h, t, reach = 0, drop = 0 }: Size) {
    const turn = narrow ? 0.26 : 0.3, body = w * Math.cos(turn) * (drop ? 1.12 : 1) + t * Math.sin(turn), wide = body + reach * Math.cos(turn), tall = h + drop;
    const zoom = Math.max(Math.min(1.42, (stageH * 0.89) / (tall * unit), narrow ? (W * (drop ? 0.74 : 0.66)) / (wide * unit) : 9), Math.min(1, (stageH * 0.5) / (tall * unit)));
    // lined up with the page's column, or further left where the window is too tight for the words beside it
    const px = wide * unit * zoom, edge = W / 2 - 20, words = 44 + 250, left = narrow ? -px / 2 : Math.max(-edge, Math.min(-300, edge - words - px));
    // a laptop turns all the way round, to show its screen instead of its lid
    return { yaw: drop ? Math.PI / 2 + turn * 0.7 : turn - Math.PI / 2, d: dist / zoom, x: left / unit / zoom + body / 2, y: (H / 2 - top - stageH * (narrow ? 0.49 : 0.505)) / unit / zoom + drop / 2, px, left, right: narrow ? px / 2 : Math.min(edge, Math.max(300, left + px + words)) };
  }

  /** How far each thing still has to run along the steel, and how it leans as it brakes. */
  let since = Infinity;
  function arrive(c: Copy) { const t = since - c.lag; return { far: t < 1.25 ? (W / unit + 1) * (1 - clamp(t / 1.25, 0, 1)) ** 4 : 0, lean: -0.035 * Math.sin(Math.PI * clamp((t - 0.45) / 0.9, 0, 1)) }; }
  function enter() { since = 0; copies.filter((c) => Math.abs(at(c)) < W / unit / 2 + 1).sort((a, b) => at(a) - at(b)).forEach((c, k) => { c.lag = k * 0.05; }); }

  const q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), UP = THREE.Object3D.DEFAULT_UP, ACROSS = new THREE.Vector3(1, 0, 0), ALONG = new THREE.Vector3(0, 0, 1), a0 = new THREE.Vector3(), a1 = new THREE.Vector3(), mid = new THREE.Vector3();
  function pose() {
    run.value = s;
    const places = new Map(copies.map((c) => [c, at(c)])), out = copies.filter((c) => c.p > 0);
    const tilt = Math.atan(RISE);
    // neighbours make room for whatever is out, and close up on the gap it leaves
    const parted = (c: Copy) => { let x = 0; for (const o of out) if (o !== c) { const f = air(o.size), k = smooth(0, 0.6, o.p); x += places.get(c)! < places.get(o)! ? Math.min(1.2, f.left / unit - 0.35 + o.slot / 2 + gap) * k : Math.max(-1.6, f.right / unit + 0.35 - o.slot / 2 - gap) * k; } return x; };
    for (const c of copies) {
      const { w, h } = c.size, x = places.get(c)! + parted(c), run_ = arrive(c), f = c.p > 0 ? air(c.size) : null, look = Math.atan(x / dist);
      const face = -c.turn - look * 0.9; // turned to the reader, so both ends of the shelf show the same faces
      // It slides straight out along its own spine, then turns quietly to its front.
      // The front stays in sight however it is dragged: the backs are blank.
      const drawn = c.lift * 0.16 + Math.min(w * 0.92, 1.9) * ease(0, 0.52, c.p), go = ease(0.34, 1, c.p), sway = ptr.x * 0.26 + (c === open ? spin : 0);
      const yaw = f ? lerp(face, clamp(f.yaw + sway, c.size.drop ? 0.6 : -2.75, c.size.drop ? 2.8 : -0.14), go) : face;
      a0.set(x + run_.far + Math.sin(face) * drawn, h / 2, -0.02 - (w * Math.cos(face)) / 2 + Math.cos(face) * drawn);
      q.setFromAxisAngle(ALONG, run_.lean).multiply(q1.setFromAxisAngle(ACROSS, f ? (-tilt + ptr.y * 0.1) * go : 0)).multiply(q1.setFromAxisAngle(UP, yaw));
      if (f) a0.lerp(a1.set(f.x, f.y, -f.d).applyQuaternion(cam.quaternion).add(cam.position), go);
      c.group.quaternion.copy(q); c.group.position.copy(a0).sub(mid.set(0, h / 2, -w / 2).applyQuaternion(q));
      const away = smooth(0.05, 0.5, c.p); c.slide?.(c.size.drop ? ease(0.5, 1, c.p) : smooth(0.72, 1, c.p));
      c.blob.position.set(c.group.position.x, c.blob.position.y, c.group.position.z); c.blob.rotation.y = yaw; c.blob.material.opacity = (dark ? 0.75 : 0.5) * (1 - away); c.blob.visible = away < 1;
    }
  }

  // ---- taking and putting back ---------------------------------------------

  // words leave before others come: the old ones fade, and only then is the note written again. The last call wins
  const LEAVE = 200; let gone = 0, writing = 0; // when the old words are out of sight, and the timer for the new ones
  function show(c: Copy | null) {
    clearTimeout(writing); stage.classList.toggle('held', !!c);
    if (note.classList.contains('on')) { note.classList.remove('on'); gone = performance.now() + LEAVE; }
    if (!c) { under.style.height = ''; return; }
    const wait = gone - performance.now(); if (wait > 0) writing = window.setTimeout(write, wait, c); else write(c);
  }
  /** On a phone the note opens under the shelf, and the page makes room for exactly its height. */
  const fit = () => { if (narrow) under.style.height = `${note.offsetHeight}px`; };
  new ResizeObserver(() => { if (note.classList.contains('on')) fit(); }).observe(note);
  function write(c: Copy) {
    const r = c.m.read, set = (k: string, t = '') => { note.querySelector(k)!.textContent = t; };
    set('h3', `${r.title}, ${r.by}`); set('.quote', r.quote && `\u201c${r.quote}\u201d`); set('.quote-by', r.quoteBy); set('.words', r.note);
    const links = note.querySelector('.links')!; links.replaceChildren();
    const link = (text: string, href: string) => { const a = document.createElement('a'); a.className = 'hl'; a.href = href; a.textContent = text; links.append(a); };
    if (r.url) link({ book: 'See the book', paper: 'Read the paper', page: 'Open the page', film: 'Watch it', video: 'Watch it', audio: 'Listen to it', laptop: 'See it' }[r.kind], r.url);
    if (r.essay) link(`I wrote about it: ${r.essay.title}`, r.essay.href);
    if (!narrow) { const f = air(c.size); note.style.left = `${300 + f.left + f.px + 44}px`; note.style.width = `${f.right - f.left - f.px - 44}px`; }
    void note.offsetHeight; // lines that were empty need a starting point to fade from
    note.classList.add('on'); fit();
  }
  function pick(c: Copy) {
    if (open === c) return put();
    open = c; hover = null; spin = 0; aim = s + at(c); v = 0; show(c); wake();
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
    return ray.intersectObjects(copies.map((c) => c.group), true)[0]?.object.userData.copy ?? null;
  };
  let drag: { x: number; y: number; last: number; t: number; v: number; moved: boolean; touch: boolean } | null = null;
  const inNote = (ev: Event) => !!(ev.target as HTMLElement).closest?.('a, .shelf-note.on');
  stage.addEventListener('pointerdown', (ev) => { if (ev.button || inNote(ev)) return; drag = { x: ev.clientX, y: ev.clientY, last: ev.clientX, t: performance.now(), v: 0, moved: false, touch: ev.pointerType === 'touch' }; });
  addEventListener('pointermove', (ev) => {
    const r = stage.getBoundingClientRect(); ptr.tx = clamp((ev.clientX - r.left) / r.width * 2 - 1, -1, 1); ptr.ty = clamp((ev.clientY - r.top) / r.height * 2 - 1, -1, 1);
    if (drag) {
      if (!drag.moved && Math.abs(ev.clientX - drag.x) > 5) { drag.moved = true; stage.setPointerCapture(ev.pointerId); stage.classList.add('drag'); aim = open ? aim : null; hover = null; }
      if (drag.moved) {
        const dx = ev.clientX - drag.last, now = performance.now(), dt = Math.max(8, now - drag.t) / 1000;
        if (open) { spin = clamp(spin + dx * 0.011, -1.5, 1.2); } else { s -= dx / unit; drag.v = lerp(drag.v, -dx / unit / dt, 0.4); }
        drag.last = ev.clientX; drag.t = now;
      }
      wake();
    } else if (ev.pointerType === 'mouse' && stage.contains(ev.target as Node)) {
      const c = inNote(ev) ? null : under_(ev); hover = c === open ? null : c; stage.classList.toggle('can', !!c); wake();
    } else if (open) wake();
  });
  const release = (ev: PointerEvent) => {
    if (!drag) return; const d = drag; drag = null; stage.classList.remove('drag');
    if (d.moved) { if (!open) v = performance.now() - d.t > 90 ? 0 : clamp(d.v, -14, 14); return wake(); }
    if (ev.type === 'pointercancel' || Math.abs(ev.clientY - d.y) > 8) return;
    const c = under_(ev); if (c) pick(c); else put();
  };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);
  stage.addEventListener('pointerleave', () => { if (!drag) { hover = null; wake(); } });
  stage.addEventListener('wheel', (ev) => {
    const d = ev.shiftKey && !ev.deltaX ? ev.deltaY : Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : 0; if (!d) return; // up and down still scroll the page
    ev.preventDefault(); if (open) { if (Math.abs(d) < 12) return; put(); }
    aim = null; v = 0; s += d / unit; wake();
  }, { passive: false });
  addEventListener('keydown', (ev) => { if (ev.key === 'Escape') put(); });
  root.querySelectorAll<HTMLButtonElement>('.shelf-items button').forEach((b) => {
    b.addEventListener('focus', () => { if (open) return; hover = nearest(b.dataset.id!); aim = s + at(hover); v = 0; wake(); });
    b.addEventListener('blur', () => { hover = null; wake(); });
    b.addEventListener('click', () => { const id = b.dataset.id!; if (open?.m.read.id === id) put(); else pick(nearest(id)); });
  });
  root.querySelectorAll<HTMLButtonElement>('.reads-arrows button').forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.dir))));

  // ---- loop: draws only while something moves ------------------------------

  let raf = 0, last = 0, awake = 0, seen = false, inView = false, built = false, entered = false;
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
      ptr.x = damp(ptr.x, ptr.tx, 6, dt); ptr.y = damp(ptr.y, ptr.ty, 6, dt); if (!drag && spin) { spin = damp(spin, 0, 4, dt); if (Math.abs(spin) < 0.001) spin = 0; }
    }
    if (since < 4) since += dt;
    let moving = since < 4 || !!v || aim !== null || !!drag || !!spin || (!!open && Math.abs(ptr.x - ptr.tx) + Math.abs(ptr.y - ptr.ty) > 0.004);
    for (const c of copies) {
      const to = c === open ? 1 : 0; if (c.p !== to) { c.p = still ? to : to ? Math.min(1, c.p + dt / 1.15) : Math.max(0, c.p - dt / 0.95); moving = true; }
      const l = c === hover ? 1 : 0; if (still) { c.lift = l; c.pull = 0; } else {
        c.pull += ((l - c.lift) * 130 - c.pull * 23) * dt; c.lift += c.pull * dt;
        if (Math.abs(c.lift - l) + Math.abs(c.pull) > 0.004) moving = true; else { c.lift = l; c.pull = 0; }
      }
    }
    pose(); draw(); if (moving || now < awake) raf = requestAnimationFrame(tick);
  }

  layout();
  // the row runs in once: when it is built and enough of the shelf is on the screen
  const begin = () => { if (entered || !built || !inView) return; entered = true; if (!calm.matches) { enter(); pose(); draw(); } root.classList.add('ready'); wake(); };
  new IntersectionObserver(([en]) => { seen = en.isIntersecting; inView = en.intersectionRatio >= 0.3; if (seen) { begin(); wake(); } }, { threshold: [0, 0.3] }).observe(stage);
  let timer = 0; new ResizeObserver(() => { if (stage.clientWidth !== W) { clearTimeout(timer); timer = window.setTimeout(layout, 120); } }).observe(stage);
  const theme = () => { if (isDark() !== dark) { dark = isDark(); room(); wake(); } };
  new MutationObserver(theme).observe(document.documentElement, { attributeFilter: ['data-theme'] }); night.addEventListener('change', theme);
  canvas.addEventListener('webglcontextlost', () => root.classList.add('flat'));
  // compile off the main thread, once for the screen and once for the reflection
  pose(); await gl.compileAsync(scene, cam); gl.setRenderTarget(mirror.getRenderTarget()); const reflected = gl.compileAsync(scene, cam); gl.setRenderTarget(null); await reflected;
  pose(); draw(); // the slow first frame, while the page is still showing its own shelf
  built = true; begin();
}
