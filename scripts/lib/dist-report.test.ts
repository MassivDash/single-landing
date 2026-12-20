import { describe, expect, it } from 'vitest';
import { analyze, type Budget, checkFiles, formatReport } from './dist-report.ts';

const budget: Budget = {
  gzipBytes: 14_000,
  brotliBytes: 12_000,
  criticalCssBytes: 8_000,
  imageBytes: 1_000,
  maxImageBytes: 400,
};
const img = (seed: string, length: number): string =>
  `data:image/png;base64,${seed.repeat(Math.ceil(length / seed.length)).slice(0, length)}`;
const page = (head: string, body = ''): string =>
  `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;

describe('analyze', () => {
  it('passes a self-contained page', () => {
    const r = analyze(
      page('<style>a{color:red}</style>', '<script type=module>1</script>'),
      budget,
    );
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.criticalCssBytes).toBe(12);
  });

  it('flags external resources', () => {
    const r = analyze(page('<style>a{}</style><link rel=stylesheet href=/x.css>'), budget);
    expect(r.errors).toContain('External resource: <link href="/x.css">');
  });

  it('allows a canonical link, which only describes the page and is never fetched', () => {
    const r = analyze(
      page('<style>a{}</style><link href=https://example.com/ rel=canonical>'),
      budget,
    );
    expect(r.errors).toEqual([]);
  });

  it('still flags links the browser fetches, even next to a metadata relation', () => {
    const r = analyze(
      page(
        '<style>a{}</style><link rel=icon href=https://example.com/i.png>' +
          '<link rel="canonical stylesheet" href=https://example.com/x.css>',
      ),
      budget,
    );
    expect(r.errors).toEqual([
      'External resource: <link href="https://example.com/i.png">',
      'External resource: <link href="https://example.com/x.css">',
    ]);
  });

  it('allows JSON-LD and other data blocks in <head>: browsers never run them', () => {
    const r = analyze(
      page('<style>a{}</style><script type="application/ld+json">{"url":"https://x"}</script>'),
      budget,
    );
    expect(r.errors).toEqual([]);
  });

  it('flags a classic script in <head> even when a module script is there too', () => {
    const r = analyze(
      page(
        '<style>a{}</style><script type=module>1</script><script type=text/javascript>2</script>',
      ),
      budget,
    );
    expect(r.errors).toEqual(['Render-blocking classic <script> in <head>']);
  });

  it('treats legacy JavaScript MIME types as classic scripts', () => {
    const r = analyze(page('<style>a{}</style><script type=text/jscript>1</script>'), budget);
    expect(r.errors).toEqual(['Render-blocking classic <script> in <head>']);
  });

  it('checks every fetching attribute of a tag, not only the first', () => {
    const r = analyze(
      page(
        '<style>a{}</style>',
        '<img alt="" src="data:x" srcset="https://example.com/2x.png 2x">',
      ),
      budget,
    );
    expect(r.errors).toEqual(['External resource: <img srcset="https://example.com/2x.png">']);
  });

  it('allows data: URIs and flags external css url()', () => {
    const r = analyze(
      page('<style>a{background:url(data:x)}b{background:url(/i.png)}</style>'),
      budget,
    );
    expect(r.errors).toEqual(['External CSS url(): /i.png']);
  });

  it('flags render-blocking scripts and missing critical CSS', () => {
    const r = analyze(page('<script>1</script>'), budget);
    expect(r.errors).toEqual([
      'Render-blocking classic <script> in <head>',
      'No critical CSS found in <head>',
    ]);
  });

  it('warns, without failing, when the code is over budget', () => {
    const r = analyze(page(`<style>${'a'.repeat(100)}</style>`), {
      ...budget,
      criticalCssBytes: 10,
    });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual(['critical CSS 100 B > budget 10 B']);
  });

  it('measures the whole file, images included', () => {
    const a = img('YWFh', 300);
    const html = page('<style>a{}</style>', `<img alt="" src="${a}">`);
    expect(analyze(html, budget).fileBytes).toBe(Buffer.byteLength(html));
  });

  it('warns when the file is too big for many email systems (20 MB)', () => {
    const huge = img('YWFh', 21 * 1024 * 1024);
    const r = analyze(page('<style>a{}</style>', `<img alt="" src="${huge}">`), {
      ...budget,
      imageBytes: Number.POSITIVE_INFINITY,
      maxImageBytes: Number.POSITIVE_INFINITY,
    });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([
      'The file is 21.0 MB: many email systems reject attachments over 20 MB. Share it through Teams, OneDrive or SharePoint instead.',
    ]);
  });
});

describe('checkFiles', () => {
  it('accepts exactly index.html', () => {
    expect(checkFiles(['index.html'])).toEqual([]);
  });

  it('rejects extra or missing files', () => {
    expect(checkFiles(['index.html', 'a.js'])).toEqual([
      'dist/ must contain only index.html, found: index.html, a.js',
    ]);
    expect(checkFiles([])).toEqual(['dist/ must contain only index.html, found: (nothing)']);
  });
});

describe('formatReport', () => {
  const report = analyze(page('<style>a{}</style>'), budget);

  it('reports success', () => {
    expect(formatReport(report, budget)).toContain(
      '✔ dist/index.html is a single self-contained file within budget',
    );
  });

  it('lists warnings but still reports success when only budgets are exceeded', () => {
    const text = formatReport({ ...report, warnings: ['big', 'bigger'] }, budget);
    expect(text).toContain(
      '⚠ warnings (the file still works; make it smaller if you can):\n  - big\n  - bigger',
    );
    expect(text).toContain('✔ dist/index.html is a single self-contained file');
    expect(text).not.toContain('within budget');
  });

  it('shows warnings above the failure when there are both', () => {
    const text = formatReport({ ...report, errors: ['broken'], warnings: ['big'] }, budget);
    expect(text).toContain('  - big\n\n✖ dist check failed:\n  - broken');
  });

  it('shows the whole file size', () => {
    expect(formatReport({ ...report, fileBytes: 3 * 1024 * 1024 }, budget)).toContain(
      'file            3.00 MB  (what you share)',
    );
  });

  it('labels code sizes and reports images separately', () => {
    const text = formatReport(
      { ...report, imageCount: 2, imageBytes: 2048, largestImageBytes: 1536 },
      budget,
    );
    expect(text).toContain('code gzip');
    expect(text).toContain(
      'images          2.00 kB  (2 inlined, largest 1.50 kB; budget 0.98 kB total, 0.39 kB each)',
    );
  });

  it('lists every error', () => {
    const text = formatReport({ ...report, errors: ['one', 'two'] }, budget);
    expect(text).toContain('✖ dist check failed:\n  - one\n  - two');
  });
});

describe('images', () => {
  const css = '<style>a{}</style>';

  it('reports inlined images and leaves them out of the code budget', () => {
    const big = img('Zm9v', 300);
    const withImage = analyze(page(css, `<img alt="" src="${big}">`), {
      ...budget,
      gzipBytes: 200,
    });
    const withoutImage = analyze(page(css, '<img alt="" src="">'), budget);
    expect(withImage.imageCount).toBe(1);
    expect(withImage.imageBytes).toBe(big.length);
    expect(withImage.largestImageBytes).toBe(big.length);
    expect(withImage.gzipBytes).toBe(withoutImage.gzipBytes);
    expect(withImage.errors).toEqual([]);
  });

  it('warns about the per-image and total image budgets', () => {
    const a = img('YWFh', 500);
    const b = img('YmJi', 600);
    const r = analyze(page(css, `<img alt="" src="${a}"><img alt="" src="${b}">`), budget);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([
      `largest image ${b.length} B > budget 400 B (compress it: WebP/AVIF, smaller dimensions)`,
      `images ${a.length + b.length} B > budget 1000 B`,
    ]);
  });

  it('warns when the same image is inlined more than once', () => {
    const a = img('YWFh', 50);
    const r = analyze(
      page(`<style>.x{background:url(${a})}</style>`, `<style>.x{background:url(${a})}</style>`),
      budget,
    );
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([
      `Image inlined 2 times (${a.length} B each): embed it once with <img>, not as a CSS background`,
    ]);
  });
});
