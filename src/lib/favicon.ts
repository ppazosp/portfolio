// The site icon: the steel mark on a dark rounded tile, so it reads on light
// and dark tab bars alike. One SVG source; the PNGs are rendered from it for
// browsers (Safari, iOS home screens) that do not use SVG icons.
import { Resvg } from '@resvg/resvg-js';
import { svg, STEEL } from './mark/chrome.mjs';

// the mark's viewBox is 114 × 120; centre it in a 64 × 64 tile with a margin
const inner = svg({ palette: STEEL }, 'fav').replace('<svg ', '<svg x="9" y="8" width="46" height="48" ');

export const tile = (radius = 14) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="#0a0a0a"/>${inner}</svg>`;

export const png = (size: number, radius?: number) =>
  new Resvg(tile(radius), { fitTo: { mode: 'width', value: size } }).render().asPng();
