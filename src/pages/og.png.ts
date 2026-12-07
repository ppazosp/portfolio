import type { APIRoute } from 'astro';
import { card, png } from '../og/render';
import { site } from '../lib/site';
import { age } from '../lib/age';

export const GET: APIRoute = async () => png(await card({ title: site.name, meta: `@ppazosp · ${age()} · engineer` }));
