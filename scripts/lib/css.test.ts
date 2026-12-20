import postcss from 'postcss';
import { describe, expect, it } from 'vitest';
import { pruneEmpty } from './css.ts';

describe('pruneEmpty', () => {
  it('removes empty rules and at-rules, innermost first', () => {
    const root = postcss.parse('@layer a{@media x{.b{}}}.c{d:e}');
    pruneEmpty(root);
    expect(root.toString()).toBe('.c{d:e}');
  });

  it('keeps statements without a block (e.g. @layer order)', () => {
    const root = postcss.parse('@layer a,b;');
    pruneEmpty(root);
    expect(root.toString()).toBe('@layer a,b;');
  });
});
