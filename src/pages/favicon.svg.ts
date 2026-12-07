import type { APIRoute } from 'astro';
import { tile } from '../lib/favicon';

// browsers draw this one at tab size, so it is the flat mark
export const GET: APIRoute = () => new Response(tile(14, true), { headers: { 'Content-Type': 'image/svg+xml' } });
