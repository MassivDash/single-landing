/**
 * Split a full stylesheet into { critical, deferred } using beasties' critical CSS as the oracle.
 *
 * Why not beasties' own `pruneSource` output? It silently drops non-critical rules nested in
 * @layer / @media, which is all of Tailwind v4. Here, decisions are made per original rule:
 * if beasties kept any selector of a rule, the whole original rule is critical. So
 * critical + deferred is exactly the full sheet (no lost rules, no duplicated declarations),
 * with @layer / @media nesting and source order preserved in both halves.
 */
import postcss, { type AtRule, type ChildNode, type Container, type Root } from 'postcss';
import { ancestors, compact, insideKeyframes, pruneEmpty } from './css.ts';

const chainOf = (node: ChildNode): string =>
  [...ancestors(node)]
    .reverse()
    .map((p) => (p.type === 'atrule' ? `@${p.name} ${p.params}` : p.selector))
    .join('>');

const declsOf = (node: Container): string =>
  (node.nodes ?? [])
    .map((n) => (n.type === 'decl' ? `${n.prop}:${n.value}${n.important ? '!' : ''}` : ''))
    .filter(Boolean)
    .join(';');

/** At-rules treated as one unit: statements (@layer a,b;) and declaration-only blocks (@property, @font-face), plus @keyframes. */
const isUnit = (n: AtRule): boolean =>
  n.name === 'keyframes' ||
  !n.nodes ||
  n.nodes.every((c) => c.type === 'decl' || c.type === 'comment');

const unitKey = (n: AtRule): string =>
  n.name === 'keyframes'
    ? `${chainOf(n)}|@keyframes ${n.params}`
    : `${chainOf(n)}|@${n.name} ${n.params}{${n.nodes ? declsOf(n) : ';'}}`;

function oracle(critical: string): (n: ChildNode) => boolean | undefined {
  const selectors = new Set<string>();
  const units = new Set<string>();
  postcss.parse(critical).walk((n) => {
    if (insideKeyframes(n)) return;
    if (n.type === 'rule') {
      for (const s of n.selectors) selectors.add(`${chainOf(n)}|${s.trim()}|${declsOf(n)}`);
    } else if (n.type === 'atrule' && isUnit(n)) units.add(unitKey(n));
  });

  /** true = critical, false = deferred, undefined = container (decided by its children). */
  return (n) => {
    if (insideKeyframes(n)) return undefined;
    if (n.type === 'atrule' && isUnit(n)) return units.has(unitKey(n));
    if (n.type === 'rule') {
      if (!n.nodes.some((c) => c.type === 'decl')) return undefined;
      const prefix = `${chainOf(n)}|`;
      const decls = declsOf(n);
      return n.selectors.some((s) => selectors.has(`${prefix}${s.trim()}|${decls}`));
    }
    return undefined;
  };
}

function keepOnly(root: Root, keep: (n: ChildNode) => boolean | undefined, want: boolean): string {
  root.walk((n) => {
    if (n.type === 'comment') return void n.remove();
    const decision = keep(n);
    if (decision === undefined || decision === want) return;
    if (n.type === 'rule') {
      // Drop this rule's own declarations; nested rules (CSS nesting) are decided separately.
      for (const c of [...n.nodes]) if (c.type === 'decl') c.remove();
    } else n.remove();
  });
  pruneEmpty(root);
  return compact(root);
}

export function splitCss(
  full: string,
  beastiesCritical: string,
): { critical: string; deferred: string } {
  const keep = oracle(beastiesCritical);
  return {
    critical: keepOnly(postcss.parse(full), keep, true),
    deferred: keepOnly(postcss.parse(full), keep, false),
  };
}
