/** Small PostCSS helpers shared by the CSS build steps. */
import type { AtRule, ChildNode, Node, Root, Rule } from 'postcss';

/** Enclosing rules and at-rules of a node, innermost first. */
export function* ancestors(node: ChildNode): Generator<AtRule | Rule> {
  for (let p: Node | undefined = node.parent; p; p = p.parent) {
    if (p.type === 'atrule') yield p as AtRule;
    else if (p.type === 'rule') yield p as Rule;
    else return;
  }
}

/** True for the frames of a @keyframes block, whose selectors (from, to, 50%) are not selectors. */
export const insideKeyframes = (n: ChildNode): boolean =>
  [...ancestors(n)].some((p) => p.type === 'atrule' && p.name === 'keyframes');

/** Remove rules and at-rules that were left with an empty block, innermost first. */
export function pruneEmpty(root: Root): void {
  for (let changed = true; changed; ) {
    changed = false;
    root.walk((n) => {
      if ((n.type === 'atrule' || n.type === 'rule') && n.nodes?.length === 0) {
        n.remove();
        changed = true;
      }
    });
  }
}

/** Serialize without the newlines PostCSS adds around edited nodes. */
export const compact = (root: Root): string =>
  root
    .toString()
    .replace(/\s*\n\s*/g, '')
    .trim();
