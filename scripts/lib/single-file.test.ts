import { describe, expect, it } from 'vitest';
import { toSingleFile } from './single-file.ts';

const files: Record<string, string> = {
  '/assets/app.css': '@layer u{.shell{color:red}.late{color:blue}}',
  '/assets/reset.css':
    ':root{--dead:1;--live:2}@layer base{table{border-collapse:collapse}p,sub{margin:var(--live)}button{font:inherit}}',
  '/assets/app.js': 'document.body.dataset.ok="1"',
};
const read = (href: string): string => {
  const f = files[href];
  if (f === undefined) throw new Error(`missing ${href}`);
  return f;
};
const viteHtml =
  '<!doctype html><html><head><title>t</title>' +
  '<script type="module" crossorigin src="/assets/app.js"></script>' +
  '<link rel="stylesheet" crossorigin href="/assets/app.css"></head>' +
  '<body>\n  <p class="shell">hi</p>\n</body></html>';

const headOf = (html: string): string => html.slice(0, html.indexOf('</head>'));
const bodyOf = (html: string): string => html.slice(html.indexOf('</head>'));

describe('toSingleFile', () => {
  it('puts critical CSS in head, the full sheet and the script at the end of body', async () => {
    const out = await toSingleFile(viteHtml, read, { critical: true });
    expect(headOf(out)).toContain('<style>@layer u{.shell{color:red}}</style>');
    expect(headOf(out)).not.toContain('.late');
    expect(bodyOf(out)).toMatch(
      /<p class=shell>hi<\/p><style>@layer u\{\.shell\{color:red\}\.late\{color:blue\}\}<\/style><script type=module>document\.body\.dataset\.ok="1"<\/script><\/body>/,
    );
    expect(out).not.toMatch(/<link|src=/);
  });

  it('puts all CSS in head when critical extraction is off', async () => {
    const out = await toSingleFile(viteHtml, read, { critical: false });
    expect(headOf(out)).toContain('<style>@layer u{.shell{color:red}.late{color:blue}}</style>');
    expect(bodyOf(out)).not.toContain('<style>');
  });

  it('passes through a page without stylesheets', async () => {
    const out = await toSingleFile('<html><head></head><body><p>x</p></body></html>', read, {
      critical: true,
    });
    expect(out).toBe('<html><head></head><body><p>x</p></body></html>');
  });

  it('rejects a document without </head>', async () => {
    await expect(
      toSingleFile('<link rel="stylesheet" href="/assets/app.css"><p>x</p>', read, {
        critical: true,
      }),
    ).rejects.toThrow('No </head>');
  });

  it('drops CSS for absent elements and variables nothing reads', async () => {
    const html = viteHtml.replace('/assets/app.css', '/assets/reset.css');
    const withButton: Record<string, string> = { ...files, '/assets/app.js': "h('button')" };
    const out = await toSingleFile(html, (href) => withButton[href] ?? read(href), {
      critical: false,
    });
    expect(out).toContain(
      '<style>:root{--live:2}@layer base{p{margin:var(--live)}button{font:inherit}}</style>',
    );
  });
});
