// Puts the site's favicon in front of every external link in an essay, when
// scripts/favicons.mjs has downloaded one for that host.
import { existsSync } from 'node:fs';

export const hostOf = (url) => new URL(url).hostname.replace(/^www\./, '');
const PUBLIC = new URL('../../public/', import.meta.url);

function walk(node, visit) {
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
}

export function rehypeLinkIcons() {
  return (tree) =>
    walk(tree, (node) => {
      const href = node.type === 'element' && node.tagName === 'a' && String(node.properties?.href ?? '');
      if (!href || !/^https?:\/\//.test(href)) return;
      const host = hostOf(href);
      if (!existsSync(new URL(`favicons/${host}.png`, PUBLIC))) return;
      node.properties.className = [...(node.properties.className ?? []), 'ext'];
      node.children.unshift({
        type: 'element', tagName: 'img',
        properties: { src: `/favicons/${host}.png`, alt: '', width: 14, height: 14, className: ['favicon'], loading: 'lazy' },
        children: [],
      });
    });
}
