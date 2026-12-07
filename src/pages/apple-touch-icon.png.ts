import type { APIRoute } from 'astro';
import { png } from '../lib/favicon';

// iOS rounds the corners itself, so the tile is square
export const GET: APIRoute = () => new Response(png(180, 0) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
