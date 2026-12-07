// The favicon is the steel PPP mark, generated from the same construction as
// the header mark.
import type { APIRoute } from 'astro';
import { svg, STEEL } from '../lib/mark/chrome.mjs';

export const GET: APIRoute = () =>
  new Response(svg({ palette: STEEL }, 'fav'), { headers: { 'Content-Type': 'image/svg+xml' } });
