// Social preview cards (1200×630), drawn at build time: the steel mark, a
// title in the site's serif and a muted line underneath, on the site's dark
// background. Satori lays out the text; resvg turns the SVG into a PNG.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { svg, STEEL } from '../lib/mark/chrome.mjs';

// read from the project root: the build bundles this file elsewhere
const font = (name: string) => readFileSync(join(process.cwd(), 'src/og/fonts', `${name}.ttf`));
const fonts = [
  { name: 'Geist', data: font('geist'), weight: 400 as const, style: 'normal' as const },
  { name: 'Geist Serif', data: font('geist-serif'), weight: 400 as const, style: 'normal' as const },
];

// the mark's viewBox is 114 × 120
const mark = `data:image/svg+xml;base64,${Buffer.from(svg({ palette: STEEL }, 'og')).toString('base64')}`;

const h = (type: string, style: Record<string, unknown>, children?: unknown) => ({ type, props: { style, children } });

export async function card({ title, meta }: { title: string; meta: string }) {
  // keep hyphenated words whole: a word joiner on each side stops a break there
  title = title.replace(/-/g, '\u2060-\u2060');
  const size = title.length > 60 ? 60 : title.length > 32 ? 72 : 88;
  const tree = h(
    'div',
    {
      // satori adds padding to the size, so this is the inner box
      width: 1040, height: 486, display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      padding: '72px 80px', background: '#0a0a0a', fontFamily: 'Geist',
    },
    [
      { type: 'img', props: { src: mark, width: 133, height: 140 } },
      h('div', { display: 'flex', flexDirection: 'column', gap: 28 }, [
        h('div', { fontFamily: 'Geist Serif', fontSize: size, lineHeight: 1.08, letterSpacing: '-0.02em', color: '#ededed', width: 1040, display: 'flex' }, title),
        h('div', { fontSize: 30, color: '#8a8a8a', display: 'flex' }, meta),
      ]),
    ],
  );
  const out = await satori(tree as any, { width: 1200, height: 630, fonts });
  return new Resvg(out, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

export const png = (body: Uint8Array) =>
  new Response(body as BodyInit, { headers: { 'Content-Type': 'image/png' } });
