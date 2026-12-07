// Turns Obsidian wikilinks into normal links, so essays can be written in Obsidian.
//   [[slug]]              -> writing link, text is the essay's title
//   [[slug|text]]         -> writing link with custom text
//   [[projects/slug|x]]   -> project link
import { readFileSync, readdirSync } from 'node:fs';

const CONTENT = new URL('../content/', import.meta.url);
const WIKILINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;

function titles() {
  const map = new Map();
  for (const dir of ['writing', 'projects']) {
    for (const file of readdirSync(new URL(`${dir}/`, CONTENT))) {
      if (!file.endsWith('.md')) continue;
      const text = readFileSync(new URL(`${dir}/${file}`, CONTENT), 'utf8');
      const title = text.match(/^title:\s*["']?(.+?)["']?\s*$/m)?.[1];
      const slug = file.replace(/\.md$/, '');
      map.set(dir === 'writing' ? slug : `projects/${slug}`, title ?? slug);
    }
  }
  return map;
}

function hrefFor(target) {
  const clean = target.trim().replace(/^posts\//, '').replace(/#.*$/, '');
  return clean.startsWith('projects/') ? `/${clean}` : `/writing/${clean}`;
}

function rewrite(node, map) {
  if (!node.children) return;
  node.children = node.children.flatMap((child) => {
    if (child.type !== 'text' || !child.value.includes('[[')) {
      rewrite(child, map);
      return [child];
    }
    const out = [];
    let last = 0;
    for (const m of child.value.matchAll(WIKILINK)) {
      if (m.index > last) out.push({ type: 'text', value: child.value.slice(last, m.index) });
      const key = m[1].trim().replace(/^posts\//, '');
      out.push({
        type: 'link',
        url: hrefFor(m[1]),
        children: [{ type: 'text', value: m[2] ?? map.get(key) ?? key }],
      });
      last = m.index + m[0].length;
    }
    if (last < child.value.length) out.push({ type: 'text', value: child.value.slice(last) });
    return out;
  });
}

export function remarkWikilinks() {
  const map = titles();
  return (tree) => rewrite(tree, map);
}
