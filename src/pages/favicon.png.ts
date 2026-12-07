import type { APIRoute } from 'astro';
import { png } from '../lib/favicon';

export const GET: APIRoute = () => new Response(png(192) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
