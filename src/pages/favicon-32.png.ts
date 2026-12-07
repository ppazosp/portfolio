import type { APIRoute } from 'astro';
import { png } from '../lib/favicon';

// rendered at its own size rather than scaled down, for sharp small tabs
export const GET: APIRoute = () => new Response(png(32) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
