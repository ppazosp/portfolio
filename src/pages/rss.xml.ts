import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { site, writing } from '../lib/site';

export async function GET(context: APIContext) {
  return rss({
    title: site.name,
    description: site.description,
    site: context.site!,
    items: (await writing()).map((e) => ({
      title: e.data.title,
      description: e.data.description,
      pubDate: e.data.date,
      link: `/writing/${e.id}/`,
    })),
  });
}
