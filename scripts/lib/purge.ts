/**
 * Drop CSS the page can never use: rules for absent elements, and variables nothing reads.
 *
 * Elements: *
 * Tailwind generates only the utilities you use, but its base reset (preflight) styles every
 * element: tables, forms, <abbr>, <sub>, <progress>… If an element name appears nowhere in the
 * shipped HTML or JS, no such element can exist, so selectors that require it are dead weight.
 * Conservative by design: any word match keeps a rule, and unparseable selectors are kept.
 * (Elements whose tag name is assembled at runtime, e.g. `'ta' + 'ble'`, are not supported.)
 */
import { parse, SelectorType } from 'css-what';
import postcss from 'postcss';
import { compact, insideKeyframes, pruneEmpty } from './css.ts';

/** Every word in the given sources, lowercased: the candidate element names. */
export function usedTokens(...sources: string[]): Set<string> {
  const words = new Set<string>();
  for (const source of sources) {
    for (const [word] of source.matchAll(/[a-z][a-z0-9-]*/gi)) words.add(word.toLowerCase());
  }
  return words;
}

/** True when every element named at the top level of the selector is in `used`. */
function canMatch(selector: string, used: ReadonlySet<string>): boolean {
  try {
    return parse(selector).every((compound) =>
      compound.every(
        (token) => token.type !== SelectorType.Tag || used.has(token.name.toLowerCase()),
      ),
    );
  } catch {
    return true;
  }
}

export function purgeUnusedElements(css: string, used: ReadonlySet<string>): string {
  const root = postcss.parse(css);
  root.walkRules((rule) => {
    if (insideKeyframes(rule)) return;
    const kept = rule.selectors.filter((s) => canMatch(s, used));
    if (kept.length === 0) rule.remove();
    else if (kept.length !== rule.selectors.length) rule.selectors = kept;
  });
  pruneEmpty(root);
  return compact(root);
}

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Variables: Tailwind sets internal custom properties (`--tw-tracking`, …) so utilities can
 * compose. One that no `var()` reads, and that the HTML/JS never mention, has no effect: drop its
 * declarations and its `@property` registration. Repeats until stable, since dropping one
 * declaration can leave the variables it read unused too.
 */
export function purgeUnusedVariables(css: string, ...sources: string[]): string {
  const root = postcss.parse(css);
  const external = sources.join('\n');
  const mentioned = (name: string): boolean =>
    new RegExp(`(?<![\\w-])${escapeRegExp(name)}(?![\\w-])`).test(external);

  for (let changed = true; changed; ) {
    changed = false;
    const reads = new Set<string>();
    root.walkDecls((d) => {
      for (const [, name] of d.value.matchAll(/var\(\s*(--[\w-]+)/g)) if (name) reads.add(name);
    });
    const unused = (name: string): boolean => !reads.has(name) && !mentioned(name);
    root.walkDecls((d) => {
      if (d.prop.startsWith('--') && unused(d.prop)) {
        d.remove();
        changed = true;
      }
    });
    root.walkAtRules('property', (rule) => {
      if (unused(rule.params.trim())) {
        rule.remove();
        changed = true;
      }
    });
  }
  pruneEmpty(root);
  return compact(root);
}
