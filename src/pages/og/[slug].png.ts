import type { APIRoute } from 'astro';
import { card, png } from '../../og/render';
import { writing, formatDate, site } from '../../lib/site';

export async function getStaticPaths() {
  return (await writing()).map((e) => ({ params: { slug: e.id }, props: { title: e.data.title, date: e.data.date } }));
}

export const GET: APIRoute = async ({ props }) =>
  png(await card({ title: props.title, meta: `${site.name} · ${formatDate(props.date)}` }));
