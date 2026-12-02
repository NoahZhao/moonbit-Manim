/* MoonManim retained SVG presentation · MIT. Input is svg_frame() output only. */
(() => {
  'use strict';
  const namespace = 'http://www.w3.org/2000/svg';

  // The engine emits one flat SVG element per line. Diff those lines before
  // parsing attributes, keeping static paths and interactive overlays intact.
  function createPresenter(container) {
    const document = container.ownerDocument;
    let root = null;
    let children = [];
    let previousKey;
    function update(previous, line, expectedRoot = false) {
      if (previous?.line === line) return previous;
      const match = /^<(svg|rect|path)\b([^>]*)\/?>$/.exec(line);
      if (!match || (expectedRoot ? match[1] !== 'svg' : match[1] === 'svg')) {
        throw new Error('Unsupported MoonManim SVG frame');
      }
      const tag = match[1];
      const attributes = new Map([...match[2].matchAll(/([\w:-]+)="([^"]*)"/g)]
        .map(attribute => [attribute[1], attribute[2]]));
      const sameTag = previous?.tag === tag;
      const node = sameTag ? previous.node : document.createElementNS(namespace, tag);
      for (const [name, value] of attributes) {
        if (!sameTag || previous.attributes.get(name) !== value) node.setAttribute(name, value);
      }
      if (sameTag) {
        for (const name of previous.attributes.keys()) {
          if (!attributes.has(name)) node.removeAttribute(name);
        }
      }
      return { node, tag, attributes, line };
    }
    return function present(markup, key) {
      const lines = markup.trim().split('\n');
      if (lines.pop() !== '</svg>') throw new Error('Incomplete MoonManim SVG frame');
      if (key !== previousKey || root?.node.parentNode !== container) {
        root = null;
        children = [];
      }
      previousKey = key;
      const nextRoot = update(root, lines[0], true);
      if (!root) container.replaceChildren(nextRoot.node);
      root = nextRoot;
      const count = lines.length - 1;
      for (let index = 0; index < count; index++) {
        const previous = children[index];
        const next = update(previous, lines[index + 1]);
        if (!previous) {
          // New engine paths go below any controls attached by the host.
          root.node.insertBefore(next.node, index ? children[index - 1].node.nextSibling : root.node.firstChild);
        } else if (next.node !== previous.node) {
          root.node.replaceChild(next.node, previous.node);
        }
        children[index] = next;
      }
      for (let index = children.length - 1; index >= count; index--) children[index].node.remove();
      children.length = count;
      return root.node;
    };
  }
  globalThis.MoonManimPlayback = { createPresenter };
})();
