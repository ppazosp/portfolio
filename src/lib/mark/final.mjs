// The PPP mark: three crescents stacked on a 2:3 diagonal, pierced by a line
// that passes under every top arm and over every bottom arm.
//
// Every measurement is a simple fraction of the crescent height H. With H = 36
// every construction point lands on a whole number.

const H = 36;
const h = H / 2;                 // 18  half height: tips at (0, ±h)

// Crescent ------------------------------------------------------------------
// Two cubics share both tips. A cubic from (0,-h) to (0,h) with both control
// points at x = c has its nose at x = (0 + 3c + 3c + 0)/8 = 3c/4, so a nose at
// reach R needs c = 4R/3.
const R = 2 * H;                 // 72  outer reach
const r = (5 / 6) * R;           // 60  inner reach: a blade, H/3 thick at the nose
const cOut = (4 / 3) * R;        // 96
const cIn = (4 / 3) * r;         // 80
const outerY = h;                // 18  controls level with the tips: a full, D-shaped nose
const innerY = h / 2;            //  9  half as high: the inner edge turns in sooner, so the band tapers to points

// Stack ---------------------------------------------------------------------
const N = 3;
const step = [H / 3, H / 2];     // (12, 18)  each crescent one step down a 2:3 diagonal
const offsets = Array.from({ length: N }, (_, k) => [k * step[0], k * step[1]]);

// Line ----------------------------------------------------------------------
// The line steps (H/3, H/2) per crescent, the same 2:3 diagonal as the stack,
// so it crosses every crescent's axis at the same point, H/2 from the tips.
// It runs H/2 past the top and bottom tips.
const slope = step[0] / step[1];                   // 2/3  (33.7 degrees from vertical)
const x0 = H / 2;                                   // 18  crosses each axis at (H/2, 0)
const yA = -h - H / 2;                              // -36
const yB = (N - 1) * step[1] + h + H / 2;           //  72
const xAt = (y) => x0 + slope * y;
const A = [xAt(yA), yA];                            // (-6, -36)
const B = [xAt(yB), yB];                            // (66, 72)
const W = H / 5;                                    // 7.2  widest point
const gap = H / 20;                                 // 1.8  cut at every crossing

// Geometry ------------------------------------------------------------------
const n = (v) => +v.toFixed(3);
const P = ([x, y]) => `${n(x)} ${n(y)}`;

const crescentD =
  `M${P([0, -h])}C${P([cOut, -outerY])} ${P([cOut, outerY])} ${P([0, h])}` +
  `C${P([cIn, innerY])} ${P([cIn, -innerY])} ${P([0, -h])}Z`;

// A needle: two quadratics meeting at sharp ends. A quadratic's midpoint is
// (A + 2C + B)/4, so a half-width of W/2 needs the control at W from the axis.
function needle(a, b, width) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const c1 = [m[0] + u[0] * width, m[1] + u[1] * width];
  const c2 = [m[0] - u[0] * width, m[1] - u[1] * width];
  return `M${P(a)}Q${P(c1)} ${P(b)}Q${P(c2)} ${P(a)}Z`;
}
const lineD = needle(A, B, W);

// View ----------------------------------------------------------------------
const pad = H / 6;                                                // 6
const vx = Math.min(0, A[0], B[0]) - pad;                         // -12
const vy = yA - pad;                                              // -42
const vw = Math.max(R + (N - 1) * step[0], A[0], B[0]) + pad - vx; // 114
const vh = yB + pad - vy;                                         // 120

// Weave ---------------------------------------------------------------------
// Each crescent's axis splits it into a top arm (above) and a bottom arm
// (below). The line is cut where it passes under a top arm; a crescent is cut
// where the line passes over its bottom arm; a lower crescent cuts the ones
// above it. Cuts are mask gaps, so the mark works on any background.
export function svg(id = 'ppp') {
  const reg = { x: vx - H, y: vy - H, w: vw + 2 * H, h: vh + 2 * H };
  const region = `x="${n(reg.x)}" y="${n(reg.y)}" width="${n(reg.w)}" height="${n(reg.h)}"`;
  const half = (k, top) => {
    const y = offsets[k][1];
    return top
      ? `<rect x="${n(reg.x)}" y="${n(reg.y)}" width="${n(reg.w)}" height="${n(y - reg.y)}"/>`
      : `<rect x="${n(reg.x)}" y="${n(y)}" width="${n(reg.w)}" height="${n(reg.y + reg.h - y)}"/>`;
  };
  const at = (k) => `transform="translate(${offsets[k].map(n).join(' ')})"`;
  const cut = (d, extra = '') =>
    `<path d="${d}" fill="#000" stroke="#000" stroke-width="${n(2 * gap)}" stroke-linejoin="round" ${extra}/>`;
  const mask = (mid, body) =>
    `<mask id="${mid}" maskUnits="userSpaceOnUse" ${region}><rect ${region} fill="#fff"/>${body}</mask>`;

  const defs = [];
  for (let k = 0; k < N; k++) {
    defs.push(`<clipPath id="${id}-t${k}">${half(k, true)}</clipPath>`);
    defs.push(`<clipPath id="${id}-b${k}">${half(k, false)}</clipPath>`);
  }
  for (let k = 0; k < N; k++) {
    // only the next crescent down overlaps this one; the one after just grazes it with a tip
    const lower = k + 1 < N ? cut(crescentD, at(k + 1)) : "";
    defs.push(mask(`${id}-c${k}`, lower + cut(lineD, `clip-path="url(#${id}-b${k})"`)));
  }
  defs.push(mask(`${id}-l`, offsets.map((_, k) => `<g clip-path="url(#${id}-t${k})">${cut(crescentD, at(k))}</g>`).join('')));

  const body =
    offsets.map((_, k) => `<path d="${crescentD}" ${at(k)} mask="url(#${id}-c${k})"/>`).join('') +
    `<path d="${lineD}" mask="url(#${id}-l)"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[vx, vy, vw, vh].map(n).join(' ')}" fill="currentColor"><defs>${defs.join('')}</defs>${body}</svg>`;
}

export { crescentD, lineD, offsets };
export const construction = { H, h, R, r, cOut, cIn, outerY, innerY, step, slope, A, B, W, gap, view: [vx, vy, vw, vh] };

