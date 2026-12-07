// Plain-text code blocks in the essays are box-drawing diagrams. Mark them as
// such and wrap every run of drawing characters in <span class="g">, so the
// lines can be drawn faint while the labels keep the text colour.
const DRAW = /([←-⇿─-▟■-◿]+)/;

function split(node) {
  if (node.type === 'text') {
    const parts = node.value.split(DRAW).filter(Boolean);
    if (parts.length === 1 && !DRAW.test(parts[0])) return [node];
    return parts.map((v) =>
      DRAW.test(v)
        ? { type: 'element', tagName: 'span', properties: { className: ['g'] }, children: [{ type: 'text', value: v }] }
        : { type: 'text', value: v },
    );
  }
  if (node.children) node.children = node.children.flatMap(split);
  return [node];
}

export function rehypeDiagrams() {
  return (tree) => {
    const visit = (node) => {
      if (node.type === 'element' && node.tagName === 'pre' && node.properties?.dataLanguage === 'plaintext') {
        const cls = node.properties.className;
        node.properties.className = [...(Array.isArray(cls) ? cls : cls ? [cls] : []), 'diagram'];
        split(node);
        return;
      }
      node.children?.forEach(visit);
    };
    visit(tree);
  };
}
