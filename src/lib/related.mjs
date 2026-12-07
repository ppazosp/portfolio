// Marks the closing "Related: [[a]], [[b]]" paragraph of an essay, so it can be
// styled as a footer line instead of body text.
export function remarkRelated() {
  return (tree) => {
    for (const node of tree.children) {
      const first = node.type === 'paragraph' && node.children[0];
      if (first?.type === 'text' && /^Related:/.test(first.value)) {
        node.data = { ...node.data, hProperties: { className: ['related'] } };
      }
    }
  };
}
