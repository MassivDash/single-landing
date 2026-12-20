import { describe, expect, it } from 'vitest';
import { purgeUnusedElements, purgeUnusedVariables, usedTokens } from './purge.ts';

const used = usedTokens('<html><body><p class="x">hi</p></body></html>', "h('button',{})");
const purge = (css: string) => purgeUnusedElements(css, used);

describe('usedTokens', () => {
  it('collects lowercased words from every source', () => {
    expect(used.has('p')).toBe(true);
    expect(used.has('button')).toBe(true);
    expect(usedTokens('<DIV>').has('div')).toBe(true);
    expect(used.has('table')).toBe(false);
  });
});

describe('purgeUnusedElements', () => {
  it('drops rules for elements that appear nowhere', () => {
    expect(purge('table{border-collapse:collapse}p{margin:0}')).toBe('p{margin:0}');
  });

  it('keeps only the used selectors of a list', () => {
    expect(purge('sub,sup,p,button{font-size:75%}')).toBe('p,button{font-size:75%}');
  });

  it('drops a complex selector when any element in it is missing', () => {
    expect(purge('ol li{x:y}body p{x:y}')).toBe('body p{x:y}');
  });

  it('only checks top-level elements, not those inside :where/:not', () => {
    expect(purge('abbr:where([title]){x:y}p:not(table){x:y}')).toBe('p:not(table){x:y}');
  });

  it('keeps selectors without elements: universal, classes, pseudo-elements, :root', () => {
    const css = '*,:after{x:y}.a{x:y}::backdrop{x:y}:root,:host{x:y}';
    expect(purge(css)).toBe(css);
  });

  it('removes at-rules left empty, inside layers', () => {
    expect(purge('@layer base{table{x:y}}@layer u{.a{x:y}}')).toBe('@layer u{.a{x:y}}');
  });

  it('leaves @keyframes alone (from/to are not elements)', () => {
    const css = '@keyframes k{from{opacity:0}to{opacity:1}}';
    expect(purge(css)).toBe(css);
  });

  it('keeps a selector it cannot parse, even if it names a missing element', () => {
    expect(purge('table ~~ p{x:y}')).toBe('table ~~ p{x:y}');
  });
});

describe('purgeUnusedVariables', () => {
  it('drops custom properties that nothing reads', () => {
    expect(purgeUnusedVariables(':root{--a:1;--b:2}.x{width:var(--a)}')).toBe(
      ':root{--a:1}.x{width:var(--a)}',
    );
  });

  it('drops the matching @property registration and empty blocks', () => {
    const css = '@property --b{syntax:"*";inherits:false}.y{--b:2}.x{color:red}';
    expect(purgeUnusedVariables(css)).toBe('.x{color:red}');
  });

  it('follows chains: a variable only read by an unused one is unused too', () => {
    expect(purgeUnusedVariables(':root{--a:1;--b:var(--a)}.x{color:red}')).toBe('.x{color:red}');
  });

  it('keeps variables read through fallbacks', () => {
    const css = ':root{--a:1}.x{width:var(--missing,var(--a))}';
    expect(purgeUnusedVariables(css)).toBe(css);
  });

  it('keeps variables mentioned in the HTML or JS, by whole name only', () => {
    const css = ':root{--a:1;--ab:2}';
    expect(purgeUnusedVariables(css, "el.style.setProperty('--a','3')")).toBe(':root{--a:1}');
  });
});
