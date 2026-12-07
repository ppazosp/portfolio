// Turns the closing "Related: [[a]], [[b]]" paragraph of an essay into a short
// list under a "Related" label, each link behind an enter arrow (the same
// arrow the home page uses for roles).
const enter = {
  type: 'enter',
  data: {
    hName: 'svg',
    hProperties: { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: '1.6', strokeLinecap: 'round', strokeLinejoin: 'round', ariaHidden: 'true' },
    hChildren: [
      { type: 'element', tagName: 'path', properties: { d: 'M5 4v7a4 4 0 0 0 4 4h11' }, children: [] },
      { type: 'element', tagName: 'path', properties: { className: ['head'], d: 'm15 10 5 5-5 5' }, children: [] },
    ],
  },
};

export function remarkRelated() {
  return (tree) => {
    tree.children = tree.children.map((node) => {
      const first = node.type === 'paragraph' && node.children[0];
      if (first?.type !== 'text' || !/^Related:/.test(first.value)) return node;
      const links = node.children.filter((c) => c.type === 'link');
      return {
        type: 'related',
        data: { hName: 'aside', hProperties: { className: ['related'] } },
        children: [
          { type: 'paragraph', data: { hProperties: { className: ['label'] } }, children: [{ type: 'text', value: 'Related' }] },
          { type: 'list', ordered: false, spread: false, children: links.map((l) => ({ type: 'listItem', spread: false, children: [{ type: 'paragraph', children: [structuredClone(enter), l] }] })) },
        ],
      };
    });
  };
}
