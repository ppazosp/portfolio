// Downloads the favicon of every site the essays, projects and reads link to,
// into public/favicons/<host>.png, and the thumbnail of every YouTube video on
// the shelf, into public/reads/<id>.jpg. Run it after adding links to a new site:
//   node scripts/favicons.mjs
// The site build only reads these files, so it never needs the network.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { hostOf } from '../src/lib/link-icons.mjs';

const root = new URL('../', import.meta.url);
const hosts = new Set();
for (const dir of ['writing', 'projects']) {
  for (const f of readdirSync(new URL(`src/content/${dir}/`, root))) {
    const text = readFileSync(new URL(`src/content/${dir}/${f}`, root), 'utf8');
    for (const m of text.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) hosts.add(hostOf(m[1]));
  }
}
for (const f of readdirSync(new URL('src/content/reads/', root)).filter((f) => f.endsWith('.md'))) {
  const url = readFileSync(new URL(`src/content/reads/${f}`, root), 'utf8').match(/^url: *["']?(https?:[^\s"']+)/m)?.[1];
  if (!url) continue;
  hosts.add(hostOf(url));
  const id = f.slice(0, -3), video = url.match(/(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/)([\w-]{11})/)?.[1];
  if (!video || existsSync(new URL(`public/reads/${id}.webp`, root)) || existsSync(new URL(`public/reads/${id}.jpg`, root))) continue;
  const res = await fetch(`https://i.ytimg.com/vi/${video}/hqdefault.jpg`);
  if (!res.ok) { console.log(`skip ${id}: ${res.status}`); continue; }
  writeFileSync(new URL(`public/reads/${id}.jpg`, root), Buffer.from(await res.arrayBuffer()));
  console.log(`saved ${id} thumbnail`);
}
for (const host of [...hosts].sort()) {
  const out = new URL(`public/favicons/${host}.png`, root);
  if (existsSync(out)) continue;
  const res = await fetch(`https://www.google.com/s2/favicons?domain=${host}&sz=64`);
  if (!res.ok) { console.log(`skip ${host}: ${res.status}`); continue; }
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log(`saved ${host}`);
}
