import type { APIRoute } from 'astro';
import { card, png } from '../og/render';
import { site } from '../lib/site';

export const GET: APIRoute = async () => png(await card({ title: site.name, meta: '@ppazosp · 22 · engineer' }));
