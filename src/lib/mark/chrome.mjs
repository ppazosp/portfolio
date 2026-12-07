// The PPP mark in glassy Y2K chrome: three tilted rings threaded on a needle,
// with an optional intro animation (pure CSS inside the SVG, no script).
//
// 3D model. Each blade is a thin ring tilted with its top arm toward the viewer.
// The needle runs through the hollow of every ring: behind each near (top) arm,
// in front of each far (bottom) arm. One light, from the top left, lights
// everything.
//   perspective  the near arm is thicker and the far arm thinner: the inner
//                curve's control heights are innerY·(1 - p) near, innerY·(1 + p) far
//   thickness    a dark side wall: the ring offset straight down by d
//   shading      chrome reflection on two facets (spine, bevel), darkened from
//                the near arm to the far arm, with a gloss line on the near rim
//   shadows      near arms shadow the needle and the rings behind them; the
//                needle shadows the far arms
//
// Paint order: halo -> whole rings -> needle -> near arms again -> sheen -> sweep.
//
// Every curve shares the ring's tips and has both controls at one x, so its
// nose sits at 3c/4.
//
// Animation (seconds): blade, blade, blade, needle, each a cut.
//   blades  arrive finished: each flies in straight from the left, from 2.2 view
//           widths away (off the page: the SVG overflows), in 0.18, speeding up
//           into a hard stop. It drags a motion-blurred copy of itself, stretched
//           3x backwards and split into cyan and magenta fringes; on impact the
//           smear pulls back into the blade and fades, and the edges flash.
//           Beat 0.26.
//   needle  flies in along its own axis from 1.6 view widths away at 0.8, in
//           0.16, with the same smear along its axis. Only the needle moves:
//           shadows on and from it fade in as it lands, so no mask changes
//           while it flies.
//   glow    halo and sheen fade in from 1.0; a light sweep crosses at 1.05
// With prefers-reduced-motion the mark is shown finished.

import { construction as C, lineD, offsets } from './final.mjs';

const n = (v) => +v.toFixed(3);
const P = ([x, y]) => `${n(x)} ${n(y)}`;
const lerp = (a, b, t) => a + (b - a) * t;
const { H, h, R, r, cOut, cIn, outerY, innerY, A, B, W, view } = C;

// perspective: near arm thicker, far arm thinner
const p = 0.4;
const inTop = innerY * (1 - p), inBot = innerY * (1 + p);
// grind line: 40% of the way from the inner edge to the outer edge
const g = 0.4;
const cG = (4 / 3) * lerp(r, R, g);
const gTop = lerp(inTop, outerY, g), gBot = lerp(inBot, outerY, g);
// side wall depth
const d = H / 30;

// region between two curves sharing the tips; each curve has its own control
// heights for the top (near) and bottom (far) halves
const band = (c1, t1, b1, c2, t2, b2) =>
  `M0 ${n(-h)}C${n(c1)} ${n(-t1)} ${n(c1)} ${n(b1)} 0 ${n(h)}C${n(c2)} ${n(b2)} ${n(c2)} ${n(-t2)} 0 ${n(-h)}Z`;
const hairline = (c, t, b, w) => band(c + (2 / 3) * w, t, b, c - (2 / 3) * w, t, b);

function needle(a, b, width, u, shift = 0) {
  const s = [u[0] * shift, u[1] * shift];
  const a2 = [a[0] + s[0], a[1] + s[1]], b2 = [b[0] + s[0], b[1] + s[1]];
  const m = [(a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2];
  return `M${P(a2)}Q${P([m[0] + u[0] * width, m[1] + u[1] * width])} ${P(b2)}Q${P([m[0] - u[0] * width, m[1] - u[1] * width])} ${P(a2)}Z`;
}

const stops = (list) => list.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ''}/>`).join('');

// glass environment: white sky, periwinkle, a deep indigo horizon, icy ground
// a palette: the environment reflected by each facet, the side wall, the halo
// and the colour of the glowing lines. GLASS is the original indigo glass.
export const GLASS = {
  spine: [[0, '#ffffff'], [0.15, '#dbe7ff'], [0.36, '#93a5dc'], [0.46, '#3b3f80'], [0.53, '#1c1d4d'], [0.62, '#6c80d4'], [0.8, '#d2e2ff'], [1, '#9ea2e6']],
  bevel: [[0, '#a9b6ee'], [0.22, '#f2f7ff'], [0.42, '#ffffff'], [0.52, '#bac7f3'], [0.6, '#4b5099'], [0.76, '#a7bdf6'], [1, '#f0f4ff']],
  rod: [[0, '#b6c4f2'], [0.14, '#ffffff'], [0.27, '#e8efff'], [0.42, '#8a98da'], [0.55, '#272a5f'], [0.68, '#5465b4'], [0.86, '#b8cbf6'], [1, '#7782c8']],
  wall: [[0, '#2a2f6e'], [1, '#12143a']],
  iris: [[0, '#7ff3ff'], [0.35, '#a99bff'], [0.65, '#ff9fd8'], [1, '#bfe9ff']],
  line: '#e4f1ff',
};
// STEEL: neutral chrome, no hue. Every environment is built from five tones,
// light to dark: sky, highlight, mid, horizon, ground.
const env = ([w, l, m, d, k]) => ({
  spine: [[0, w], [0.15, l], [0.36, m], [0.46, d], [0.53, k], [0.62, m], [0.8, l], [1, m]],
  bevel: [[0, m], [0.22, l], [0.42, w], [0.52, l], [0.6, d], [0.76, m], [1, l]],
  rod: [[0, m], [0.14, w], [0.27, l], [0.42, m], [0.55, k], [0.68, d], [0.86, l], [1, m]],
  wall: [[0, d], [1, k]],
});
export const STEEL = {
  ...env(['#ffffff', '#e4e6e9', '#a3a8ae', '#44484e', '#17191c']),
  iris: [[0, '#f2f4f7'], [0.5, '#9aa1a9'], [1, '#e9ecf0']],
  line: '#f4f6f8',
};
const DEPTH = [[0, '#ffffff', 0.16], [0.42, '#ffffff', 0], [0.55, '#000000', 0], [1, '#05061a', 0.45]];

export const timing = {
  blade: { start: 0, stagger: 0.26, dur: 0.18, travel: 2.2 },  // travel: how far left it starts, in view widths
  smear: { stretch: 3, close: 0.2 },                 // motion blur: how far it stretches back; how fast it settles after impact
  needle: { start: 0.8, dur: 0.16, travel: 1.6 },    // travel: how far up its axis it starts, in view widths
  settle: 0.15,                                      // shadows on and from the needle fade in as it lands
  flash: 0.45,
  glow: { start: 1.0, dur: 0.45 },
  sweep: { start: 1.05, dur: 0.5 },
};

export function svg({ animate = false, freezeAt = null, palette = {} } = {}, id = 'ppp') {
  const pal = { ...GLASS, ...palette };
  const [vx, vy, vw, vh] = view;
  const big = `x="${n(vx - H)}" y="${n(vy - H)}" width="${n(vw + 2 * H)}" height="${n(vh + 2 * H)}"`;
  const at = (k) => `translate(${offsets[k].map(n).join(' ')})`;
  const ks = offsets.map((_, k) => k);
  const T = timing;

  // needle frame: light from the top left; u is the unit normal facing the light
  const L = [-0.6, -0.8];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
  let u = [-(B[1] - A[1]) / len, (B[0] - A[0]) / len];
  if (u[0] * L[0] + u[1] * L[1] < 0) u = [-u[0], -u[1]];
  const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  const lit = [m[0] + (u[0] * W) / 2, m[1] + (u[1] * W) / 2];
  const dark = [m[0] - (u[0] * W) / 2, m[1] - (u[1] * W) / 2];
  const sd = [0.6 * H / 15, 0.8 * H / 15];
  // the needle moves in a frame rotated onto its axis: there, it lies along x
  const theta = (Math.atan2(B[1] - A[1], B[0] - A[0]) * 180) / Math.PI;
  const rot = (deg) => `rotate(${n(deg)} ${n(m[0])} ${n(m[1])})`;
  const tipX = m[0] + len / 2; // the leading point (B) in that frame

  const blade = band(cOut, outerY, outerY, cIn, inTop, inBot);
  const spine = band(cOut, outerY, outerY, cG, gTop, gBot);
  const bevel = band(cG, gTop, gBot, cIn, inTop, inBot);
  const grind = hairline(cG, gTop, gBot, H / 90);
  const edge = hairline(cIn, inTop, inBot, H / 70);
  const crest = hairline(cOut, outerY, outerY, H / 80);
  const spec = needle(A, B, W * 0.22, u, (W / 2) * 0.5);
  const rim = needle(A, B, W * 0.12, u, -(W / 2) * 0.74);

  // light sweep: a soft diagonal band crossing the whole view
  const sweepW = vw * 0.35;

  // motion blur with chromatic fringes: blur along x only, then a cyan copy
  // shifted up and a magenta copy shifted down, screened over a sharper white
  // core, all shifted back so the smear sits behind the moving piece
  const motionBlur = (fid, region, sx) =>
    `<filter id="${fid}" filterUnits="userSpaceOnUse" ${region} color-interpolation-filters="sRGB">` +
    `<feGaussianBlur in="SourceGraphic" stdDeviation="${n(sx)} ${n(H / 90)}" result="b"/>` +
    `<feColorMatrix in="b" type="matrix" values="0 0 0 0 0.3 0 0 0 0 0.95 0 0 0 0 1 0 0 0 1 0" result="cy"/>` +
    `<feOffset in="cy" dy="${n(-H / 28)}" result="cyo"/>` +
    `<feColorMatrix in="b" type="matrix" values="0 0 0 0 1 0 0 0 0 0.35 0 0 0 0 0.95 0 0 0 1 0" result="mg"/>` +
    `<feOffset in="mg" dy="${n(H / 28)}" result="mgo"/>` +
    `<feGaussianBlur in="SourceGraphic" stdDeviation="${n(sx / 2.5)} 0" result="core"/>` +
    `<feBlend in="cyo" in2="mgo" mode="screen" result="cm"/>` +
    `<feBlend in="core" in2="cm" mode="screen" result="all"/>` +
    `<feOffset in="all" dx="${n(-sx)}"/></filter>`;

  // A slash: the finished blade flies in straight from the left, from off the
  // page, speeding up into a hard stop, dragging a motion-blurred copy of itself
  // stretched backwards from its nose. CSS transforms on SVG use user units with
  // the origin at (0, 0).
  const D = T.blade.travel * vw;
  const Dn = T.needle.travel * vw;
  const total = T.blade.dur + T.smear.close, hit = n((T.blade.dur / total) * 100);
  const nTotal = T.needle.dur + T.smear.close, nHit = n((T.needle.dur / nTotal) * 100);
  const stretchAbout = (x, tx, sx) => `translateX(${n(tx)}px) translate(${n(x)}px,0) scaleX(${sx}) translate(${n(-x)}px,0)`;
  const ride = (k, tx, sx) => stretchAbout(offsets[k][0] + R, tx, sx);
  const cut = 'cubic-bezier(.6,0,.9,.5)';
  const sel = `[data-mark="${id}"]`;
  const landed = T.needle.start + T.needle.dur;

  const css = !animate ? '' : `<style>
${sel} [class]{will-change:transform,opacity}
${ks.map((k) => `.${id}-s${k}{animation:${id}-s${k} ${T.blade.dur}s ${cut} both}
/* hidden while waiting at the start point, which can sit inside a wide window */
@keyframes ${id}-s${k}{0%{transform:translateX(${n(-D)}px);opacity:0}1%{opacity:1}to{transform:none;opacity:1}}
.${id}-w${k}{opacity:0;animation:${id}-w${k} ${n(total)}s linear both}
@keyframes ${id}-w${k}{0%{transform:${ride(k, -D, T.smear.stretch)};opacity:0;animation-timing-function:${cut}}1%{opacity:.95}${hit}%{transform:${ride(k, 0, 1.15)};opacity:.95;animation-timing-function:cubic-bezier(.3,0,.2,1)}100%{transform:${ride(k, 0, 1)};opacity:0}}`).join('\n')}
.${id}-needle{animation:${id}-needle ${T.needle.dur}s ${cut} both}
@keyframes ${id}-needle{0%{transform:translateX(${n(-Dn)}px);opacity:0}1%{opacity:1}to{transform:none;opacity:1}}
.${id}-nsmear{opacity:0;animation:${id}-nsmear ${n(nTotal)}s linear both}
@keyframes ${id}-nsmear{0%{transform:${stretchAbout(tipX, -Dn, T.smear.stretch)};opacity:0;animation-timing-function:${cut}}1%{opacity:.95}${nHit}%{transform:${stretchAbout(tipX, 0, 1.1)};opacity:.95;animation-timing-function:cubic-bezier(.3,0,.2,1)}100%{transform:${stretchAbout(tipX, 0, 1)};opacity:0}}
.${id}-settle{animation:${id}-fade ${T.settle}s ease-out both}
.${id}-flash{opacity:0;animation:${id}-flash ${T.flash}s cubic-bezier(.2,.7,.3,1) both}
.${id}-glow{animation:${id}-fade ${T.glow.dur}s ease-out both}
.${id}-sweep{opacity:0;animation:${id}-sweep ${T.sweep.dur}s cubic-bezier(.4,0,.2,1) both}
@keyframes ${id}-fade{from{opacity:0}to{opacity:1}}
@keyframes ${id}-flash{0%{opacity:0}10%{opacity:1}100%{opacity:0}}
@keyframes ${id}-sweep{from{transform:translateX(${n(-sweepW * 1.5)}px);opacity:1}to{transform:translateX(${n(vw + sweepW)}px);opacity:1}}${freezeAt != null ? `
${sel} *{animation-play-state:paused!important}` : ''}
@media (prefers-reduced-motion:reduce){${sel} *{animation:none!important}}
</style>`;
  const delay = (s) => (animate ? ` style="animation-delay:${n(s - (freezeAt ?? 0))}s"` : '');
  const bladeDelay = (k) => T.blade.start + k * T.blade.stagger;
  const cls = (c) => (animate ? ` class="${id}-${c}"` : '');
  // wrap anything that belongs to blade k so it slashes in with it
  const slash = (k, x) => (animate ? `<g class="${id}-s${k}"${delay(bladeDelay(k))}>${x}</g>` : x);
  // anything that only exists once the needle is in place
  const settled = (x) => (animate ? `<g${cls('settle')}${delay(landed)}>${x}</g>` : x);
  // the needle in motion: rotate onto its axis, slide along x, rotate back
  const flying = (c, x, s = T.needle.start) => `<g transform="${rot(theta)}"><g${cls(c)}${delay(s)}><g transform="${rot(-theta)}">${x}</g></g></g>`;

  const defs = `
<clipPath id="${id}-near"><rect x="${n(-H)}" y="${n(-h - H)}" width="${n(4 * H)}" height="${n(h + H)}"/></clipPath>
<clipPath id="${id}-far"><rect x="${n(-H)}" y="0" width="${n(4 * H)}" height="${n(h + H)}"/></clipPath>
<clipPath id="${id}-needle"><path d="${lineD}"/></clipPath>
<linearGradient id="${id}-spine" gradientUnits="userSpaceOnUse" x1="0" y1="${n(-h)}" x2="0" y2="${n(h)}">${stops(pal.spine)}</linearGradient>
<linearGradient id="${id}-bevel" gradientUnits="userSpaceOnUse" x1="0" y1="${n(-h)}" x2="0" y2="${n(h)}">${stops(pal.bevel)}</linearGradient>
<linearGradient id="${id}-depth" gradientUnits="userSpaceOnUse" x1="0" y1="${n(-h)}" x2="0" y2="${n(h)}">${stops(DEPTH)}</linearGradient>
<linearGradient id="${id}-wall" gradientUnits="userSpaceOnUse" x1="0" y1="${n(-h)}" x2="0" y2="${n(h)}">${stops(pal.wall)}</linearGradient>
<linearGradient id="${id}-rod" gradientUnits="userSpaceOnUse" x1="${n(lit[0])}" y1="${n(lit[1])}" x2="${n(dark[0])}" y2="${n(dark[1])}">${stops(pal.rod)}</linearGradient>
<linearGradient id="${id}-iris" gradientUnits="userSpaceOnUse" x1="${n(vx)}" y1="${n(vy)}" x2="${n(vx + vw)}" y2="${n(vy + vh)}">${stops(pal.iris)}</linearGradient>
<linearGradient id="${id}-sweepg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${n(sweepW)}" y2="0">
  <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
</linearGradient>
${motionBlur(`${id}-mb`, `x="${n(-3 * H)}" y="${n(-h - H)}" width="${n(R + 5 * H)}" height="${n(2 * h + 2 * H)}"`, H / 3)}
${motionBlur(`${id}-mbn`, `x="${n(m[0] - len / 2 - 3 * H)}" y="${n(m[1] - W - H)}" width="${n(len + 5 * H)}" height="${n(2 * W + 2 * H)}"`, H / 2.5)}
<filter id="${id}-soft" filterUnits="userSpaceOnUse" ${big}><feGaussianBlur stdDeviation="${n(H / 26)}"/></filter>
<filter id="${id}-halo" filterUnits="userSpaceOnUse" ${big}><feGaussianBlur stdDeviation="${n(H / 9)}"/></filter>
<filter id="${id}-glint" filterUnits="userSpaceOnUse" ${big}><feGaussianBlur stdDeviation="${n(H / 220)}"/></filter>
<filter id="${id}-bloom" filterUnits="userSpaceOnUse" ${big}><feGaussianBlur stdDeviation="${n(H / 70)}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

  // a ring: side wall, two chrome facets, depth shading from near to far, then
  // the glowing lines (grind, cutting edge, outline) and a gloss on the near rim
  const bladeEl = (k, clip) =>
    `<g transform="${at(k)}"${clip ? ` clip-path="url(#${id}-${clip})"` : ''}>` +
    `<path d="${blade}" transform="translate(0 ${n(d)})" fill="url(#${id}-wall)"/>` +
    `<path d="${spine}" fill="url(#${id}-spine)" fill-opacity="0.92"/>` +
    `<path d="${bevel}" fill="url(#${id}-bevel)" fill-opacity="0.92"/>` +
    `<path d="${blade}" fill="url(#${id}-depth)"/>` +
    `<g filter="url(#${id}-bloom)">` +
    `<path d="${grind}" fill="#fff" opacity="0.85"/>` +
    `<path d="${edge}" fill="${pal.line}"/>` +
    `<path d="${blade}" fill="none" stroke="${pal.line}" stroke-opacity="0.8" stroke-width="${n(H / 130)}"/>` +
    `<path d="${crest}" fill="#fff" clip-path="url(#${id}-near)"/>` +
    `</g></g>`;
  const silhouette = (k, clip, fill) =>
    slash(k, `<g transform="${at(k)}"${clip ? ` clip-path="url(#${id}-${clip})"` : ''}><path d="${blade}" fill="${fill}"/></g>`);

  const needleBody =
    `<path d="${lineD}" fill="url(#${id}-rod)" fill-opacity="0.95"/>` +
    `<g clip-path="url(#${id}-needle)">` +
    `<path d="${rim}" fill="${pal.line}" opacity="0.6" filter="url(#${id}-glint)"/>` +
    `<path d="${spec}" fill="#fff" filter="url(#${id}-bloom)"/>` +
    `</g>` +
    `<path d="${lineD}" fill="none" stroke="${pal.line}" stroke-opacity="0.8" stroke-width="${n(H / 130)}" filter="url(#${id}-bloom)"/>`;

  // shadows only land on what is behind their caster. Receivers that are the
  // needle use its resting place: those shadows appear once it has landed.
  const recv = (mid, body) => `<mask id="${id}-${mid}" maskUnits="userSpaceOnUse" ${big}>${body}</mask>`;
  const restingLine = `<path d="${lineD}" fill="#fff"/>`;
  const masks =
    recv('rl', ks.map((k) => silhouette(k, 'far', '#fff')).join('')) +
    ks.map((k) => recv(`rt${k}`, ks.filter((j) => j !== k).map((j) => silhouette(j, null, '#fff')).join('') + restingLine)).join('') +
    recv('all', ks.map((k) => silhouette(k, null, '#fff')).join('') + restingLine);
  const shadow = (caster, mid) =>
    `<g mask="url(#${id}-${mid})"><g transform="translate(${n(sd[0])} ${n(sd[1])})" filter="url(#${id}-soft)" opacity="0.55">${caster}</g></g>`;

  const halo =
    // the fade sits outside the blur: a filtered group whose content is fully
    // transparent renders as a black box in Chrome
    `<g opacity="0.65"><g${cls('glow')}${delay(T.glow.start)}><g filter="url(#${id}-halo)">` +
    ks.map((k) => `<g transform="${at(k)}"><path d="${blade}" fill="url(#${id}-iris)"/></g>`).join('') +
    `<path d="${lineD}" fill="url(#${id}-iris)"/></g></g></g>`;

  // motion smears: a white copy of each piece through the motion-blur filter.
  // The fade lives on the animated wrapper, never inside the filter.
  const smears = !animate ? '' :
    ks.map((k) =>
      `<g class="${id}-w${k}"${delay(bladeDelay(k))}><g transform="${at(k)}"><g filter="url(#${id}-mb)"><path d="${blade}" fill="#fff"/></g></g></g>`).join('') +
    `<g transform="${rot(theta)}"><g${cls('nsmear')}${delay(T.needle.start)}><g filter="url(#${id}-mbn)"><path d="${lineD}" transform="${rot(-theta)}" fill="#fff"/></g></g></g>`;

  const sweep = !animate ? '' :
    `<g mask="url(#${id}-all)" style="mix-blend-mode:screen"><g transform="skewX(-24)"><rect${cls('sweep')}${delay(T.sweep.start)} x="0" y="${n(vy - H)}" width="${n(sweepW)}" height="${n(vh + 2 * H)}" fill="url(#${id}-sweepg)"/></g></g>`;

  // impact flashes: the edges in white, glowing, the moment each piece lands
  const flashes = !animate ? '' :
    ks.map((k) =>
      `<g transform="${at(k)}"><g${cls('flash')}${delay(bladeDelay(k) + T.blade.dur)}><g filter="url(#${id}-bloom)">` +
      `<path d="${edge}" fill="#fff" stroke="#fff" stroke-width="${n(H / 60)}"/>` +
      `<path d="${grind}" fill="#fff"/>` +
      `<path d="${blade}" fill="#fff" fill-opacity="0.35" stroke="#fff" stroke-width="${n(H / 90)}"/>` +
      `</g></g></g>`).join('') +
    `<g${cls('flash')}${delay(landed)}><g filter="url(#${id}-bloom)">` +
      `<path d="${lineD}" fill="#fff" fill-opacity="0.35" stroke="#fff" stroke-width="${n(H / 90)}"/>` +
      `<path d="${spec}" fill="#fff"/></g></g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view.map(n).join(' ')}" overflow="${animate ? 'visible' : 'hidden'}"${animate ? ` data-mark="${id}"` : ''}>${css}<defs>${defs}${masks}</defs>` +
    halo +
    smears +
    ks.map((k) => slash(k, bladeEl(k, null))).join('') +
    settled(shadow(`<path d="${lineD}" fill="#05070c"/>`, 'rl')) +
    (animate ? flying('needle', needleBody) : needleBody) +
    settled(ks.map((k) => shadow(silhouette(k, 'near', '#05070c'), `rt${k}`)).join('')) +
    ks.map((k) => slash(k, bladeEl(k, 'near'))).join('') +
    `<g opacity="0.2" style="mix-blend-mode:screen"><rect ${big} fill="url(#${id}-iris)" mask="url(#${id}-all)"${cls('glow')}${delay(T.glow.start)}/></g>` +
    flashes +
    sweep +
    `</svg>`;
}

