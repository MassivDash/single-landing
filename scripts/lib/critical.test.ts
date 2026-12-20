import { describe, expect, it } from 'vitest';
import { splitCss } from './critical.ts';

describe('splitCss', () => {
  it('splits a flat sheet', () => {
    expect(splitCss('.a{color:red}.b{color:blue}', '.a{color:red}')).toEqual({
      critical: '.a{color:red}',
      deferred: '.b{color:blue}',
    });
  });

  it('keeps @layer and @media nesting in both halves (beasties alone loses the deferred half)', () => {
    const full =
      '@layer t,u;@layer t{:root{--x:1}}@layer u{.a{color:red}.b{color:blue}@media (min-width:1px){.b{color:red}.a{x:y}}}';
    const beasties =
      '@layer t,u;@layer t{:root{--x:1}}@layer u{.a{color:red}@media (min-width:1px){.a{x:y}}}';
    expect(splitCss(full, beasties)).toEqual({
      critical: beasties,
      deferred: '@layer u{.b{color:blue}@media (min-width:1px){.b{color:red}}}',
    });
  });

  it('keeps a whole selector list critical instead of duplicating its declarations', () => {
    expect(splitCss(':root,:host{--x:1}', ':root{--x:1}')).toEqual({
      critical: ':root,:host{--x:1}',
      deferred: '',
    });
  });

  it('does not match the same selector in a different layer', () => {
    expect(splitCss('@layer x{.a{color:red}}', '.a{color:red}').deferred).toBe(
      '@layer x{.a{color:red}}',
    );
  });

  it('treats @property and @keyframes as units', () => {
    const full =
      '@property --p{syntax:"*";inherits:false}@keyframes k{to{opacity:0}}@keyframes j{to{opacity:1}}';
    const r = splitCss(full, '@property --p{syntax:"*";inherits:false}@keyframes k{to{opacity:0}}');
    expect(r.critical).toBe('@property --p{syntax:"*";inherits:false}@keyframes k{to{opacity:0}}');
    expect(r.deferred).toBe('@keyframes j{to{opacity:1}}');
  });
});
