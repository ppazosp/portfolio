// The site icon: the steel mark on a white rounded tile. One SVG source; the PNGs are rendered from it for
// browsers (Safari, iOS home screens) that do not use SVG icons.
import { Resvg } from '@resvg/resvg-js';
import { svg, STEEL } from './mark/chrome.mjs';
import { svg as flatSvg } from './mark/final.mjs';

// the mark's viewBox is 114 × 120 with its own padding; let it fill most of
// the 64 × 64 tile so it stays legible at tab size
const inner = svg({ palette: STEEL }, 'fav').replace('<svg ', '<svg x="2" y="1" width="60" height="63" ');

// at tab size the steel shading turns to grey mush, so small icons use the
// flat mark (same geometry, solid ink) instead
const flat = flatSvg('favflat').replace('<svg ', '<svg x="2" y="1" width="60" height="63" color="#111111" ');

export const tile = (radius = 14, small = false) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="#ffffff"/>${small ? flat : inner}</svg>`;

export const png = (size: number, radius?: number) =>
  new Resvg(tile(radius, size <= 48), { fitTo: { mode: 'width', value: size } }).render().asPng();
