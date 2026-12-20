import { describe, expect, it } from 'vitest';
import { escapeTag, inlineAssets, insertBeforeBodyEnd } from './inline.ts';

const files: Record<string, string> = {
  '/a.css': '.a{color:red}',
  '/a.js': 'console.log("</script>")',
};
const read = (href: string): string => {
  const f = files[href];
  if (f === undefined) throw new Error(href);
  return f;
};

describe('inlineAssets', () => {
  it('inlines stylesheets in place and moves scripts to the end of body', () => {
    const html =
      '<html><head><script type="module" crossorigin src="/a.js"></script>' +
      '<link rel="stylesheet" href="/a.css"></head><body><p>x</p></body></html>';
    const out = inlineAssets(html, read);
    expect(out).toBe(
      '<html><head><style>.a{color:red}</style></head><body><p>x</p>' +
        '<script type="module">console.log("<\\/script>")</script></body></html>',
    );
  });

  it('drops preload hints and noscript fallbacks', () => {
    const html =
      '<head><link rel="modulepreload" href="/x.js"><noscript><link rel="stylesheet" href="/a.css"></noscript></head>';
    expect(inlineAssets(html, read)).toBe('<head></head>');
  });

  it('leaves unrelated links alone', () => {
    const html = '<link rel="icon" href="data:,">';
    expect(inlineAssets(html, read)).toBe(html);
  });
});

describe('escapeTag', () => {
  it('escapes <!-- in scripts so the parser never enters the double-escaped state', () => {
    expect(escapeTag('a="<!--<script>"', 'script')).toBe('a="<\\x21--<script>"');
  });

  it('keeps escaped scripts valid JS, including unicode regexes', () => {
    const code = 'return [/<!--/u.test("<!--"), "<!--"]';
    expect(new Function(escapeTag(code, 'script'))()).toEqual([true, '<!--']);
  });

  it('leaves <!-- alone in styles', () => {
    expect(escapeTag('/*<!--*/', 'style')).toBe('/*<!--*/');
  });

  it('escapes closing tags case-insensitively', () => {
    expect(escapeTag('a</STYLE>b', 'style')).toBe('a<\\/STYLE>b');
  });
});

describe('insertBeforeBodyEnd', () => {
  it('inserts before the last </body>, case-insensitively', () => {
    expect(insertBeforeBodyEnd('<BODY>a</BODY>', 'x')).toBe('<BODY>ax</BODY>');
  });

  it('appends when there is no </body>', () => {
    expect(insertBeforeBodyEnd('<p>a</p>', 'x')).toBe('<p>a</p>x');
  });
});
