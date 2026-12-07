// Downloads the favicon of every site the essays and projects link to, into
// public/favicons/<host>.png. Run it after adding links to a new site:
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
for (const host of [...hosts].sort()) {
  const out = new URL(`public/favicons/${host}.png`, root);
  if (existsSync(out)) continue;
  const res = await fetch(`https://www.google.com/s2/favicons?domain=${host}&sz=64`);
  if (!res.ok) { console.log(`skip ${host}: ${res.status}`); continue; }
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log(`saved ${host}`);
}
