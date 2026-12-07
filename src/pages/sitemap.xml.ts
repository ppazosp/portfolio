import type { APIContext } from 'astro';
import { writing } from '../lib/site';

// home plus every post; the site is small enough that a hand-built sitemap beats a dependency
export async function GET(context: APIContext) {
  const urls = [
    { loc: new URL('/', context.site), lastmod: undefined as Date | undefined },
    ...(await writing()).map((e) => ({ loc: new URL(`/writing/${e.id}/`, context.site), lastmod: e.data.date })),
  ];
  const body = urls
    .map((u) => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod.toISOString().slice(0, 10)}</lastmod>` : ''}</url>`)
    .join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
